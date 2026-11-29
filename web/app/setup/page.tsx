import Link from 'next/link';

export default function Page() {
  return (
    <>
      <header className="head"><h1>Setup</h1><p className="lede">Grow your home, and teach it to look after itself.</p></header>
      <section className="grid">
        <Link href="/setup/add" className="card"><span className="t">Add a device</span><span className="st">Find new devices and put them in a room.</span></Link>
        <Link href="/automations" className="card"><span className="t">Automations</span><span className="st">When this happens, do that.</span></Link>
      </section>
    </>
  );
}
