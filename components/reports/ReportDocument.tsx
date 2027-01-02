import "./report.css";
import {
  formatReportDate,
  formatReportValue,
  type Report,
  type ReportRow,
  type ReportTable,
} from "@/lib/reports/model";
import { formatInr } from "@/lib/format-inr";

/** A4-friendly HTML rendering of a typed report. No hooks, so it can be server rendered. */

function Rows({ rows }: { rows: ReportRow[] }) {
  return (
    <dl className="se-rows">
      {rows.map((row, index) => (
        <div key={`${row.label}-${index}`}>
          <dt>{row.label}</dt>
          <dd>{formatReportValue(row.value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Table({ table }: { table: ReportTable }) {
  return (
    <section className="se-block">
      <h4>{table.title}</h4>
      <div className="se-table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Item</th>
              {table.columns.map((column, index) => (
                <th key={`${column}-${index}`} scope="col">{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rowIndex) => (
              <tr key={`${row.label}-${rowIndex}`}>
                <th scope="row">{row.label}</th>
                {row.cells.map((cell, index) => (
                  <td key={index} className={cell.kind === "text" ? "se-text" : "se-number"}>
                    {formatReportValue(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.note ? <p className="se-muted">{table.note}</p> : null}
    </section>
  );
}

export function ReportDocument({ report }: { report: Report }) {
  return (
    <article className="se-report">
      <header>
        <p className="se-muted">SalaryExit India</p>
        <h3>{report.title}</h3>
        <p className="se-muted">
          Report date: {formatReportDate(report.reportDate)} · {report.financialYear} · Calculation version:{" "}
          {report.calculationVersion}
        </p>
        {report.illustrative ? <p className="se-illustrative">Illustrative — fictional data</p> : null}
      </header>

      {report.summary.length > 0 ? (
        <section className="se-block">
          <h4>Summary</h4>
          <Rows rows={report.summary} />
        </section>
      ) : null}

      {report.inputs.length > 0 ? (
        <section className="se-block">
          <h4>Inputs</h4>
          <Rows rows={report.inputs} />
        </section>
      ) : null}

      {report.tables.map((table) => (
        <Table key={table.title} table={table} />
      ))}

      {report.bars.map((group) => {
        const max = Math.max(1, ...group.bars.map((bar) => Math.abs(bar.value)));
        return (
          <section key={group.title} className="se-block">
            <h4>{group.title}</h4>
            {group.bars.map((bar, index) => (
              <div key={`${bar.label}-${index}`} style={{ marginBottom: 6 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <span>{bar.label}</span>
                  <span>{formatInr(bar.value)}</span>
                </div>
                <div className="se-bar" aria-hidden>
                  <span style={{ width: `${(Math.abs(bar.value) / max) * 100}%` }} />
                </div>
              </div>
            ))}
          </section>
        );
      })}

      {report.scenarios.map((scenario) => (
        <section key={scenario.name} className="se-block">
          <h4>Scenario: {scenario.name}</h4>
          <p className="se-muted">{scenario.description}</p>
          <Rows rows={scenario.rows} />
        </section>
      ))}

      {report.assumptions.length > 0 ? (
        <section className="se-block">
          <h4>Assumptions</h4>
          <ul>
            {report.assumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {report.checklist.length > 0 ? (
        <section className="se-block">
          <h4>Checklist</h4>
          <ul className="se-checklist">
            {report.checklist.map((item) => (
              <li key={item}>
                <span aria-hidden>☐ </span>
                {item}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {report.documents.map((document) => (
        <section key={document.title} className="se-block">
          <h4>{document.title}</h4>
          <p className="se-letter">{document.body}</p>
        </section>
      ))}

      <section className="se-block">
        <h4>Limitations</h4>
        <ul>
          {report.limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      {report.sources.length > 0 ? (
        <section className="se-block">
          <h4>Sources</h4>
          <ul>
            {report.sources.map((source) => (
              <li key={source.url}>
                {source.label}: <a href={source.url} target="_blank" rel="noopener noreferrer">{source.url}</a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <footer className="se-block se-muted">Support: {report.supportContact}</footer>
    </article>
  );
}
