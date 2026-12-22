/**
 * Links that open a new GitHub issue to report a mistake.
 *
 * Label text and photos never leave the device, so a report carries only what the app itself knows:
 * which page it came from, the additive code on an additive page, and the data version. The one exception is
 * `unknownReport`, which carries the single ingredient name the person chose to send. The person
 * writes the rest, and sees it all on GitHub before anything is sent.
 */
export const REPO = 'https://github.com/go3-14/ingrii';

export type ReportPlace =
  | { kind: 'additive'; code: string; name: string; dataVersion: string }
  | { kind: 'result'; source: 'label' | 'barcode' | 'typed' | 'sample'; dataVersion: string }
  | { kind: 'lesson'; id: string; title: string };

const SOURCE: Record<Extract<ReportPlace, { kind: 'result' }>['source'], string> = {
  label: 'a label photo',
  barcode: 'a barcode (Open Food Facts)',
  typed: 'typed-in text',
  sample: 'a made-up example',
};

const WARNING =
  'This report is public. Please do not paste anything personal (your name, health details or photos of yourself).';

const issue = (title: string, body: string) =>
  `${REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;

/** Asks us to add one ingredient. The person sees `body` before they follow the link: it is all that is filled in. */
export function unknownReport(name: string): { url: string; body: string } {
  const short = name.replace(/\s+/g, ' ').trim().slice(0, 60);
  const body = `Unknown ingredient: ${short}`;
  return { url: issue(body, body), body };
}

export function reportUrl(place: ReportPlace): string {
  const { title, lines } = describe(place);
  const body = [...lines, '', 'What is wrong:', '', '', '---', WARNING].join('\n');
  return issue(title, body);
}

function describe(place: ReportPlace): { title: string; lines: string[] } {
  switch (place.kind) {
    case 'additive':
      return {
        title: `Data error: ${place.code} ${place.name}`,
        lines: [`Additive: ${place.code} ${place.name}`, `Data version: ${place.dataVersion}`],
      };
    case 'result':
      return {
        title: 'Mistake in a result',
        lines: [`Result from ${SOURCE[place.source]}`, `Data version: ${place.dataVersion}`],
      };
    case 'lesson':
      return { title: `Mistake in a lesson: ${place.title}`, lines: [`Lesson: ${place.id} (${place.title})`] };
  }
}
