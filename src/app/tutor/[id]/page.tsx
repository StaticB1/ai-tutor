import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getOriginal, ITEMS } from "@/content/items";
import { variantsOf } from "@/content/variants";
import { publicItem } from "@/lib/tutor/catalog";
import { renderMaths } from "@/lib/render-maths";
import { itemArt } from "@/lib/art";
import type { Item } from "@/lib/tutor/types";
import { TutorSession } from "@/components/tutor-session";

export function generateStaticParams() {
  return ITEMS.map((i) => ({ id: i.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const item = getOriginal((await params).id);
  return { title: item ? `${item.topic} (${item.subject})` : "Question" };
}

/** What the browser gets of a question: nothing hidden. */
function shown(item: Item) {
  return { item: publicItem(item), questionHtml: renderMaths(item.question) };
}

export default async function TutorPage({ params }: { params: Promise<{ id: string }> }) {
  const item = getOriginal((await params).id);
  if (!item) notFound();
  return (
    <TutorSession
      key={item.id}
      {...shown(item)}
      variants={variantsOf(item).map(shown)}
      all={ITEMS.map((i) => ({ id: i.id, subject: i.subject, topic: i.topic, level: i.level, skill: i.skill, art: itemArt(i) }))}
    />
  );
}
