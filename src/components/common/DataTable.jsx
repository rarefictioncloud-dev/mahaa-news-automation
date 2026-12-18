export default function DataTable({columns,rows}){
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead><tr className="text-neutral-500">{columns.map(c => <th key={c.label} className="p-3 font-medium">{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r,i) => (
            <tr key={r.id ?? i} className="border-t border-neutral-100 hover:bg-neutral-50">
              {columns.map(c => <td key={c.label} className="p-3">{c.render(r)}</td>)}
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={columns.length} className="border-t border-neutral-100 p-10 text-center text-neutral-400">Nothing here yet.</td></tr>}
        </tbody>
      </table>
    </div>
  )
}