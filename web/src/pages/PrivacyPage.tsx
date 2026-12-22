import { useNavigate } from 'react-router-dom';
import { REPO } from '../report/report';
import { BackIcon } from '../ui/icons';

/**
 * What the app does with people's data. Every statement here must stay true of the code:
 * check `barcode/lookup.ts`, `state/history.ts`, `state/useLocalStorage.ts` and `ocr/paddle.worker.ts`
 * before changing either.
 */
export function PrivacyPage() {
  const navigate = useNavigate();
  return (
    <div className="page">
      <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
        <BackIcon />
      </button>
      <h1 className="title">Privacy</h1>
      <p className="note">Draft: this page has not had a legal review yet.</p>

      <section className="prose">
        <h2 className="h2">Short version</h2>
        <p>
          Ingrii has no accounts and no server of its own. Your photos, the label text and your profile stay on this
          device. The only thing it sends anywhere is a barcode, when you scan one.
        </p>
      </section>

      <section className="prose">
        <h2 className="h2">Photos and label text</h2>
        <p>
          Labels are read on this device. The reading software is downloaded from this site the first time you scan, not
          from anyone else.
        </p>
        <p>Photos are kept only while you look at the result, and are never saved.</p>
      </section>

      <section className="prose">
        <h2 className="h2">What is saved on this device</h2>
        <p>
          Your lists (additives and allergens to flag) and the notes you add about ingredients are saved in this
          browser. So are the scans you choose to save to history: their text, nutrition values, pack sizes and the
          claims you ticked, up to 100 scans. The colour theme you pick is saved too.
        </p>
        <p>
          Nothing of this is sent to us or anyone else. You can delete scans and notes under Me. Export puts all of it
          in a file on your device, and where that file goes is up to you. Clearing this site's data in your browser
          removes everything.
        </p>
      </section>

      <section className="prose">
        <h2 className="h2">What is sent</h2>
        <p>
          <b>Barcodes.</b> When you scan a barcode, the number alone is sent to{' '}
          <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">
            Open Food Facts
          </a>{' '}
          to look up the product. Like any website, they see your internet address.
        </p>
        <p>
          <b>Visiting the site.</b> The site is hosted on GitHub Pages, which sees your internet address when your
          browser loads it. Ingrii itself has no analytics, ads or tracking.
        </p>
        <p>
          <b>Sharing.</b> A share picture is made on this device. It goes only where you send it, and never includes
          your profile.
        </p>
        <p>
          <b>Reporting a mistake.</b> This opens a public page on GitHub, where you need an account. It fills in only
          which page you were on and the data version, never the label text. What you write there is public.
        </p>
        <p>
          <b>Telling us about an unknown ingredient.</b> This is the one case where a word from your label is filled in:
          the name of that ingredient, shown to you first. Your note is not included, and nothing is sent until you
          submit it on GitHub.
        </p>
      </section>

      <section className="prose">
        <h2 className="h2">Questions</h2>
        <p>
          The code is public at{' '}
          <a href={REPO} target="_blank" rel="noopener noreferrer">
            github.com/go3-14/ingrii
          </a>
          , so anyone can check these statements.
        </p>
      </section>
    </div>
  );
}
