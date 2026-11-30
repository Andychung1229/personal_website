import type { Metadata } from "next";
import Image from "next/image";
import { NavBar } from "@/components/NavBar";
import space from "@/data/my-space.json";
import { siteConfig, type LinkItem } from "@/data/site";
import { Gallery } from "./Gallery";
import { NbaScoreboard } from "./NbaScoreboard";
import { TravelMap } from "./TravelMap";

type SpaceEntry = {
  id: string;
  title: string;
  description: string;
  image?: { src: string; alt: string };
  links?: LinkItem[];
};

const entries: SpaceEntry[] = space.entries;
const description = "Photos, notes, and things I’d like to share.";

export const metadata: Metadata = {
  title: `My Space | ${siteConfig.profile.name}`,
  description
};

export default function MySpacePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <NavBar onMySpace />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-14 sm:py-20">
        <h1 className="text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
          My Space
        </h1>
        <p className="mt-4 text-lg leading-8 text-slate-600">{description}</p>
        <nav aria-label="On this page" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-teal-800">
          <a href="#nba" className="underline underline-offset-4">NBA</a>
          <a href="#travel-map" className="underline underline-offset-4">Travel Map</a>
          <a href="#gallery" className="underline underline-offset-4">Gallery</a>
        </nav>

        <NbaScoreboard />
        <TravelMap />
        <Gallery />

        {entries.length > 0 && (
          <ul className="mt-10 grid gap-5 sm:grid-cols-2">
            {entries.map((entry) => (
              <li key={entry.id} className="soft-panel min-w-0 overflow-hidden rounded-2xl">
                <article className="p-5 sm:p-6">
                  {entry.image && (
                    <div className="relative mb-5 aspect-[4/3] overflow-hidden rounded-xl bg-slate-100">
                      <Image
                        src={entry.image.src}
                        alt={entry.image.alt}
                        fill
                        sizes="(min-width: 1152px) 500px, (min-width: 640px) 45vw, 90vw"
                        className="object-contain"
                      />
                    </div>
                  )}
                  <h2 className="break-words text-xl font-semibold text-slate-950">{entry.title}</h2>
                  <p className="mt-2 whitespace-pre-line break-words leading-7 text-slate-600">
                    {entry.description}
                  </p>
                  {entry.links && entry.links.length > 0 && (
                    <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
                      {entry.links.map((link) => (
                        <li key={link.href}>
                          <a href={link.href} className="font-medium text-teal-800 underline underline-offset-4 hover:text-teal-950">
                            {link.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              </li>
            ))}
          </ul>
        )}
      </main>
      <footer className="mx-auto w-full max-w-6xl px-5 py-10 text-sm text-slate-500">
        <div className="border-t border-slate-900/10 pt-6">{siteConfig.site.footer}</div>
      </footer>
    </div>
  );
}
