const M = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export default function Bars({ data }) {
  const max = Math.max(1, ...data.map((d) => Number(d.total)));
  return (
    <div className="bars" role="img" aria-label="Receita por mês">
      {data.map((d) => <div className="b" key={d.ym} title={`${d.ym}: ${(Number(d.total) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`}><i style={{ height: (Number(d.total) / max) * 100 + '%' }} /><span>{M[Number(d.ym.slice(5)) - 1]}</span></div>)}
    </div>
  );
}
