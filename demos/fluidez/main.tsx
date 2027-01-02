import "../../src/the-kit-core.css";
import "./demo.css";
import * as React from "react";
import { createRoot } from "react-dom/client";
import { Heatmap, type HeatmapCell } from "../../src/components/ui/heatmap";
import { HeatmapAntes } from "./antes/heatmap";
import { BarList, type BarListItem } from "../../src/components/ui/bar-list";
import { Treemap, type TreemapItem } from "../../src/components/ui/treemap";
import { Sankey, type SankeyNode } from "../../src/components/ui/sankey";
import { WidgetBoard, type WidgetBoardItem } from "../../src/components/ui/widget-board";
import { DataTable } from "../../src/components/ui/data-table";
import antes from "./antes-medidas.json";
import despues from "./despues-medidas.json";

const COLORS = ["#8a8a8a", "#6e6e6e", "#a3a3a3", "#5a5a5a", "#bdbdbd", "#747474"];

function heatCells(n: number, seed: number): HeatmapCell[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `d${i}`,
    label: `Día ${i + 1}`,
    value: ((i * 17 + seed * 13) % 40) + (i % 7 === 0 ? 0 : 3),
  }));
}
function bars(n: number, seed: number): BarListItem[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `r${i}`,
    label: `Fila ${i + 1}`,
    value: ((i * 11 + seed * 19) % 90) + 8,
  })).sort((a, b) => b.value - a.value);
}
function tiles(n: number, seed: number): TreemapItem[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `t${i}`,
    label: `Bloque ${i + 1}`,
    value: ((i * 7 + seed * 5) % 50) + 4,
    color: COLORS[i % COLORS.length]!,
  }));
}
function nodes(n: number, seed: number, side: string): SankeyNode[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `${side}${i}`,
    label: `${side} ${i + 1}`,
    value: ((i * 9 + seed * 3) % 40) + 5,
    color: COLORS[i % COLORS.length]!,
  }));
}
function widgets(n: number): WidgetBoardItem[] {
  return Array.from({ length: n }, (_, i) => ({ id: `w${i}`, size: [4, 6, 8, 4][i % 4]! }));
}
type Row = { id: string; name: string; n: number; city: string };
function tableRows(n: number, seed: number): Row[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `x${i}`,
    name: `Item ${i + 1}`,
    n: ((i * 13 + seed * 7) % 400) + 1,
    city: ["Norte", "Sur", "Este", "Oeste"][i % 4]!,
  }));
}

function avg(rows: { piece: string; mode: string; fps: number; scriptMs: number; styleMs: number; layoutMs: number }[], piece: string, mode: string) {
  const hit = rows.filter((r) => r.piece === piece && r.mode === mode);
  const mean = (key: "fps" | "scriptMs" | "styleMs" | "layoutMs") =>
    hit.reduce((s, r) => s + r[key], 0) / (hit.length || 1);
  return { fps: mean("fps"), scriptMs: mean("scriptMs"), styleMs: mean("styleMs"), layoutMs: mean("layoutMs") };
}

const ROWS = [
  ["heatmap", "few"],
  ["heatmap", "many"],
  ["bar-list", "few"],
  ["bar-list", "many"],
  ["treemap", "few"],
  ["treemap", "many"],
  ["sankey", "few"],
  ["sankey", "many"],
  ["widget-board", "few"],
  ["widget-board", "many"],
  ["data-table", "few"],
  ["data-table", "many"],
  ["combo", "many"],
] as const;

function App() {
  const [n, setN] = React.useState(40);
  const [tick, setTick] = React.useState(0);
  const [theme, setTheme] = React.useState<"dark" | "light">("dark");
  const [answer, setAnswer] = React.useState("");
  const heat = Math.max(28, Math.round((n / 100) * 371));
  const list = Math.max(8, Math.round((n / 100) * 120));
  const tilesN = Math.max(8, Math.round((n / 100) * 48));
  const sankeyN = Math.max(4, Math.round((n / 100) * 16));
  const widgetN = Math.max(6, Math.round((n / 100) * 24));
  const tableN = Math.max(20, Math.round((n / 100) * 400));
  const [board, setBoard] = React.useState(() => widgets(widgetN));
  React.useEffect(() => setBoard(widgets(widgetN)), [widgetN]);
  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.classList.toggle("light", theme === "light");
  }, [theme]);

  return (
    <main className="page">
      <header>
        <h1>Fluidez con muchos datos</h1>
        <p>
          Medido en esta VM, no en la PC de Cristian. Carga al medir: antes {antes.loadBefore.loadavg}; después{" "}
          {despues.loadBefore.loadavg}. 4 núcleos.
        </p>
      </header>

      <section className="tools">
        <label>
          Cantidad de datos
          <input type="range" min={10} max={100} value={n} onChange={(e) => setN(Number(e.target.value))} />
          <span>
            {heat} celdas · {list} filas
          </span>
        </label>
        <button type="button" onClick={() => setTick((v) => v + 1)}>
          Cambiar valores
        </button>
        <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
          {theme === "dark" ? "Claro" : "Oscuro"}
        </button>
      </section>

      <section>
        <h2>Heatmap antes y después</h2>
        <div className="pair">
          <div>
            <p>Antes</p>
            <HeatmapAntes label="Año antes" cells={heatCells(heat, tick)} rows={7} />
          </div>
          <div>
            <p>Después</p>
            <Heatmap label="Año después" cells={heatCells(heat, tick)} rows={7} />
          </div>
        </div>
      </section>

      <section>
        <h2>Las otras piezas, ahora</h2>
        <BarList label="Filas" items={bars(list, tick)} />
        <div className="tile">
          <Treemap label="Mapa" items={tiles(tilesN, tick)} />
        </div>
        <Sankey label="Flujo" sources={nodes(sankeyN, tick, "De")} targets={nodes(sankeyN, tick + 1, "A")} />
        <WidgetBoard
          items={board}
          nameOf={(item) => item.id}
          renderItem={(item) => <div className="widget">{item.id}</div>}
        />
        <DataTable
          label="Tabla"
          rows={tableRows(tableN, tick)}
          rowKey={(row) => row.id}
          columns={[
            { id: "name", label: "Nombre", value: (row) => row.name },
            { id: "n", label: "N", value: (row) => row.n },
            { id: "city", label: "Ciudad", value: (row) => row.city },
          ]}
        />
      </section>

      <section>
        <h2>Números de la VM</h2>
        <p>Promedio de dos corridas. Script, estilo y layout en ms durante 700 ms después del cambio. No son cuadros por segundo solos.</p>
        <table>
          <thead>
            <tr>
              <th>Pieza</th>
              <th>Datos</th>
              <th>fps antes</th>
              <th>fps después</th>
              <th>script antes</th>
              <th>script después</th>
              <th>estilo antes</th>
              <th>estilo después</th>
              <th>layout antes</th>
              <th>layout después</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([piece, mode]) => {
              const a = avg(antes.results, piece, mode);
              const b = avg(despues.results, piece, mode);
              return (
                <tr key={piece + mode}>
                  <td>{piece}</td>
                  <td>{mode === "few" ? "pocos" : "muchos"}</td>
                  <td>{a.fps.toFixed(1)}</td>
                  <td>{b.fps.toFixed(1)}</td>
                  <td>{a.scriptMs.toFixed(1)}</td>
                  <td>{b.scriptMs.toFixed(1)}</td>
                  <td>{a.styleMs.toFixed(1)}</td>
                  <td>{b.styleMs.toFixed(1)}</td>
                  <td>{a.layoutMs.toFixed(1)}</td>
                  <td>{b.layoutMs.toFixed(1)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="ask">
        <h2>¿Se suma a the-kit?</h2>
        <div className="tools">
          <button type="button" onClick={() => setAnswer("Sí")}>
            Sí
          </button>
          <button type="button" onClick={() => setAnswer("No")}>
            No
          </button>
          <button type="button" onClick={() => setAnswer("Todavía no")}>
            Todavía no
          </button>
        </div>
        {answer && <p>Quedó anotado acá: {answer}. Falta tu respuesta de verdad.</p>}
        <p className="note">
          No probé lector de pantalla real, ni la PC de Cristian, ni el arrastre del tablero con muchos bloques.
        </p>
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
