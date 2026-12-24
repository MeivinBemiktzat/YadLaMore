import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Wizard } from '@/components/Wizard';
import { TOOLS, TOOL_ORDER, isToolId } from '@/lib/tools';

type Props = { params: Promise<{ tool: string }> };

export const generateStaticParams = () => TOOL_ORDER.map((tool) => ({ tool }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tool } = await params;
  return { title: isToolId(tool) ? TOOLS[tool].name : undefined };
}

export default async function CreatePage({ params }: Props) {
  const { tool } = await params;
  if (!isToolId(tool)) notFound();
  return <Wizard tool={tool} />;
}
