export default function SetupScreen({ problems }) {
  return (
    <main className="mx-auto min-h-full max-w-xl px-5 py-12">
      <h1 className="text-3xl font-bold">FlowMap needs a little setup</h1>
      <p className="mt-3 text-muted">The map and reviews cannot load until these values are fixed:</p>
      <ul className="mt-4 space-y-2">
        {problems.map(([name, problem]) => (
          <li key={name} className="error-box"><code className="font-semibold break-all">{name}</code> {problem}.</li>
        ))}
      </ul>
      <ol className="mt-6 list-decimal space-y-2 pl-5">
        <li>Copy <code>.env.example</code> to <code>.env.local</code> and fill in the values.</li>
        <li>In Supabase, run <code>supabase/schema.sql</code> in the SQL editor.</li>
        <li>Stop the dev server and run <code>npm run dev</code> again.</li>
      </ol>
      <p className="mt-6 text-muted">The README explains where to find each value.</p>
    </main>
  );
}
