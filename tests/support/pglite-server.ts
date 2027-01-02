/**
 * Test and local e2e only: serves an in-process PGlite over the Postgres wire
 * protocol, so the application’s real `postgres` driver can use it through
 * DATABASE_URL. PGlite is a single session, so one connection at a time holds it
 * from the start of a request sequence until the session is idle again. That is
 * real Postgres SQL and transaction behaviour, but not concurrent sessions.
 */

import type { PGlite } from "@electric-sql/pglite";
import { createServer, type AddressInfo, type Socket } from "node:net";

const int32 = (value: number) => {
  const buffer = Buffer.alloc(4);
  buffer.writeInt32BE(value);
  return buffer;
};

const message = (type: string, body: Buffer) =>
  Buffer.concat([Buffer.from(type), int32(body.length + 4), body]);

const parameter = (name: string, value: string) => message("S", Buffer.from(`${name}\0${value}\0`));

const GREETING = Buffer.concat([
  message("R", int32(0)),
  parameter("server_version", "17.0"),
  parameter("client_encoding", "UTF8"),
  parameter("server_encoding", "UTF8"),
  parameter("DateStyle", "ISO, MDY"),
  parameter("integer_datetimes", "on"),
  parameter("standard_conforming_strings", "on"),
  message("K", Buffer.concat([int32(1), int32(1)])),
  message("Z", Buffer.from("I")),
]);

/** Splits backend output into whole messages. */
function split(output: Uint8Array): Buffer[] {
  const bytes = Buffer.from(output);
  const messages: Buffer[] = [];
  for (let at = 0; at + 5 <= bytes.length; ) {
    const end = at + 1 + bytes.readInt32BE(at + 1);
    messages.push(bytes.subarray(at, end));
    at = end;
  }
  return messages;
}

export async function servePglite(db: PGlite, port = 0) {
  let tail: Promise<void> = Promise.resolve();
  const acquire = () => {
    let release!: () => void;
    const previous = tail;
    tail = new Promise<void>((resolve) => (release = resolve));
    return previous.then(() => release);
  };

  const sockets = new Set<Socket>();
  const server = createServer((socket) => {
    sockets.add(socket);
    let buffer = Buffer.alloc(0);
    let started = false;
    let release: (() => void) | null = null;
    let work: Promise<void> = Promise.resolve();

    const handle = async (frame: Buffer) => {
      release ??= await acquire();
      const type = String.fromCharCode(frame[0]);
      const replies = split(await db.execProtocolRaw(new Uint8Array(frame)));
      // ReadyForQuery only answers a simple query or a Sync.
      const forward = replies.filter((reply) => reply[0] !== 0x5a || type === "Q" || type === "S");
      if (forward.length) socket.write(Buffer.concat(forward));
      const ready = forward.find((reply) => reply[0] === 0x5a);
      if (ready && ready[5] === 0x49) {
        release();
        release = null;
      }
    };

    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      for (;;) {
        if (!started) {
          if (buffer.length < 8 || buffer.length < buffer.readInt32BE(0)) return;
          const code = buffer.readInt32BE(4);
          buffer = buffer.subarray(buffer.readInt32BE(0));
          if (code === 80877103 || code === 80877104) {
            socket.write("N");
          } else {
            started = true;
            socket.write(GREETING);
          }
          continue;
        }
        if (buffer.length < 5 || buffer.length < 1 + buffer.readInt32BE(1)) return;
        const frame = Buffer.from(buffer.subarray(0, 1 + buffer.readInt32BE(1)));
        buffer = buffer.subarray(frame.length);
        if (frame[0] === 0x58) {
          socket.end();
          return;
        }
        work = work
          .then(() => handle(frame))
          .catch(() => {
            socket.destroy();
          });
      }
    });

    socket.on("error", () => {});
    socket.on("close", () => {
      sockets.delete(socket);
      work = work.then(async () => {
        if (!release) return;
        await db.exec("ROLLBACK").catch(() => {});
        release();
        release = null;
      });
    });
  });

  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  return {
    url: `postgres://salaryexit:local@127.0.0.1:${(server.address() as AddressInfo).port}/postgres`,
    async close() {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
