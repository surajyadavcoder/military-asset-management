import Sidebar from './Sidebar';

export default function Layout({ children, title, actions }) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 min-w-0">
        <header className="bg-white border-b border-slate-200 px-8 py-5 flex items-center justify-between sticky top-0 z-10">
          <h2 className="text-xl font-semibold text-slate-800">{title}</h2>
          <div className="flex items-center gap-3">{actions}</div>
        </header>
        <div className="p-8">{children}</div>
      </main>
    </div>
  );
}
