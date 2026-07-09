type PageLayoutProps = {
  title: string;
  description?: string;
  children: React.ReactNode;
};

export default function PageLayout({
  title,
  description,
  children,
}: PageLayoutProps) {
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-200 p-8 dark:from-slate-950 dark:to-slate-900">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {title}
          </h1>
          {description && (
            <p className="mt-1 text-sm text-slate-500">{description}</p>
          )}
        </div>
        {children}
      </div>
    </main>
  );
}
