export default function PageHeader({title,children}){
  const today = new Date().toLocaleDateString('en-IN', { weekday:'long', day:'numeric', month:'long' })
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <p className="text-sm text-neutral-500">{today}</p>
      </div>
      {children}
    </header>
  )
}