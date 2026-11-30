import Image from "next/image";
import gallery from "@/data/gallery.json";

type Album = {
  id: string;
  title: string;
  photos: Array<{ src: string; alt: string }>;
};

const albums: Album[] = gallery.albums;

export function Gallery() {
  return (
    <section id="gallery" aria-labelledby="gallery-title" className="mt-12 scroll-mt-24">
      <h2 id="gallery-title" className="text-2xl font-semibold text-slate-950">Gallery</h2>
      {albums.length > 0 ? (
        <div className="mt-5 space-y-8">
          {albums.map((album) => (
            <section className="soft-panel rounded-2xl p-5 sm:p-6" key={album.id} aria-labelledby={`album-${album.id}`}>
              <h3 className="text-lg font-semibold text-slate-950" id={`album-${album.id}`}>{album.title}</h3>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {album.photos.map((photo) => (
                  <li key={photo.src}>
                    <a href={photo.src} className="relative block aspect-[4/3] overflow-hidden rounded-xl bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
                      <Image
                        src={photo.src}
                        alt={photo.alt}
                        fill
                        sizes="(min-width: 1152px) 360px, (min-width: 1024px) 30vw, (min-width: 640px) 45vw, 85vw"
                        className="object-contain"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-slate-600">Photos coming soon.</p>
      )}
    </section>
  );
}
