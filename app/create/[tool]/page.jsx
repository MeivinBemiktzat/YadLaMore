import { notFound } from 'next/navigation';
import { getTool, TOOLS } from '@/lib/tools';
import Wizard from '@/components/Wizard';

export function generateStaticParams() {
  return TOOLS.map((t) => ({ tool: t.id }));
}

export async function generateMetadata({ params }) {
  const { tool } = await params;
  const t = getTool(tool);
  return { title: t ? `${t.title} · יד למורה` : 'יד למורה' };
}

export default async function CreatePage({ params }) {
  const { tool } = await params;
  const t = getTool(tool);
  if (!t) notFound();
  // Pass only the serialisable tool id; the client looks up the full definition.
  return <Wizard toolId={t.id} />;
}
