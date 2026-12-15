import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/gallery.css';

const galleryImages = [
  '/images/aot_poster.jpg',
  '/images/attack_titan.jpg',
  '/images/eren_cover.jpg',
  '/images/AOT EYES.jpg',
  '/images/reown.jpg',
  '/images/freedom_poster.jpg',
  '/images/Attack on Titan retro.jpg',
  '/images/ATTACK ON TITAN.jpg',
  '/images/꒰ ・connie matching.jpg',
  '/images/colossal_titan.jpg',
  '/images/download (34).jpg',
  '/images/download (39).jpg',
  '/images/armored.jpg',
  '/images/armored_titan.jpg',
  '/images/zeke/Pieck Finger by Pogzart.jpg',
  '/images/genesis/ymir tree.jpg',
  '/images/genesis/Ymir.jpg',
  '/images/genesis/ymir tree.jpg',
];

export default function GalleryPage() {
  usePageTitle('The Archives | Attack on Titan');

  return (
    <div className="page-gallery p-4 md:p-8">
      <nav className="max-w-7xl mx-auto flex justify-between items-center mb-16 border-b-2 border-gray-800 pb-8">
        <Link to="/" className="text-xl md:text-2xl gothic-title tracking-widest text-white hover:text-red-800 transition">
          ← BACK TO PARADIS
        </Link>
        <h1 className="text-3xl md:text-4xl gothic-title text-red-800 tracking-widest">THE ARCHIVES</h1>
      </nav>

      <div className="max-w-7xl mx-auto">
        <div className="masonry-grid">
          {galleryImages.map((src, idx) => (
            <img key={`${src}-${idx}`} src={src} alt="" className="grid-item" />
          ))}
        </div>
      </div>

      <footer className="text-center mt-24 text-gray-600 border-t border-gray-800 pt-12 px-4">
        <h3 className="gothic-title text-2xl text-gray-400 mb-4">Shingeki no Kyojin Fan Project</h3>
        <p className="text-sm font-medium leading-relaxed uppercase tracking-wide max-w-2xl mx-auto">
          This is a fanpage web project made by Pratap.
          <br />
          <br />
          Copyright to the content lies with the official creators, publishers, and original artists. Sources used can be found all over the internet through some efforts.
        </p>
        <p className="text-red-900 impact-text text-lg mt-8 tracking-[0.3em] uppercase">Shinzou wo Sasageyo!</p>
      </footer>
    </div>
  );
}
