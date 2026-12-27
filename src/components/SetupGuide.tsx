import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

interface SetupGuideProps {
  folder: string;
  rosterPath: string;
}

const SAMPLE_ROSTER = `{
  "defaultThreshold": 0.52,
  "people": [
    {
      "file": "alex_rivera.jpg",
      "name": "Alex Rivera",
      "role": "Member",
      "clearance": "Founding Access",
      "greeting": "Welcome back, Alex.",
      "emotionMessages": {
        "happy": {
          "title": "Golden Key Unlocked",
          "message": "Your smile opened the private studio showcase.",
          "perk": "Private Showcase"
        },
        "surprised": {
          "title": "First Look Activated",
          "message": "Fresh concepts are now unlocked for you.",
          "perk": "Early Previews"
        }
      }
    }
  ]
}`;

export function SetupGuide({ folder, rosterPath }: SetupGuideProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SAMPLE_ROSTER);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="mx-auto max-w-[1040px] px-6 py-8 lg:px-8">
      <div className="border-b border-[#1F2733] pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
          Project-File Setup
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#94A3B8]">
          Persona Gate enrolls authorized people directly from image files stored in your repository. No web upload form is exposed to visitors, and all biometric matching runs locally inside the browser.
        </p>
      </div>

      <div className="mt-8 space-y-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-[#1F2733] bg-[#10151D] p-5">
            <p className="font-mono text-xs text-[#38BDF8]">01</p>
            <h2 className="mt-2 text-base font-semibold text-[#F1F5F9]">
              Add a photo file
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
              Drop a clear <code className="font-mono text-xs text-[#CBD5E1]">.jpg</code>,{' '}
              <code className="font-mono text-xs text-[#CBD5E1]">.png</code>, or{' '}
              <code className="font-mono text-xs text-[#CBD5E1]">.webp</code> portrait directly into{' '}
              <code className="font-mono text-xs text-[#CBD5E1]">{folder}/</code>.
            </p>
          </div>

          <div className="rounded-xl border border-[#1F2733] bg-[#10151D] p-5">
            <p className="font-mono text-xs text-[#38BDF8]">02</p>
            <h2 className="mt-2 text-base font-semibold text-[#F1F5F9]">
              Customize messages
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
              Optionally add an entry in{' '}
              <code className="font-mono text-xs text-[#CBD5E1]">{rosterPath}</code> to assign a display name, role, greeting, and personal emotion messages.
            </p>
          </div>

          <div className="rounded-xl border border-[#1F2733] bg-[#10151D] p-5">
            <p className="font-mono text-xs text-[#38BDF8]">03</p>
            <h2 className="mt-2 text-base font-semibold text-[#F1F5F9]">
              Reload and scan
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
              Click <span className="font-medium text-[#F1F5F9]">Reload Files</span> in the Authorized view (or refresh the page). The app reads the file and builds its 128-point face descriptor automatically.
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#1F2733] bg-[#10151D]">
          <div className="flex items-center justify-between border-b border-[#1F2733] px-5 py-3">
            <span className="font-mono text-xs text-[#CBD5E1]">{rosterPath}</span>
            <button
              type="button"
              onClick={handleCopy}
              className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-[#2C3849] bg-[#151C26] px-2.5 py-1 text-xs font-medium text-[#F1F5F9] transition-colors hover:border-[#38BDF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#38BDF8]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Template
                </>
              )}
            </button>
          </div>
          <pre className="overflow-x-auto p-5 font-mono text-xs leading-relaxed text-[#CBD5E1]">
            <code>{SAMPLE_ROSTER}</code>
          </pre>
        </div>

        <div className="grid grid-cols-1 gap-6 border-t border-[#1F2733] pt-8 md:grid-cols-2">
          <div>
            <h3 className="text-base font-semibold text-[#F1F5F9]">
              Portrait framing tips
            </h3>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#94A3B8]">
              <li>Use one face per image, centered and looking toward the lens.</li>
              <li>Avoid sunglasses, heavy backlight, or extreme side angles.</li>
              <li>A calm, neutral portrait matches expressions more reliably.</li>
              <li>Files without a roster entry auto-enroll using their filename.</li>
            </ul>
          </div>

          <div>
            <h3 className="text-base font-semibold text-[#F1F5F9]">
              Calibration threshold
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
              Identity matching uses Euclidean distance between 128-point face descriptors. Lower values mean stricter matching. A default of{' '}
              <span className="font-mono text-xs text-[#CBD5E1] tabular-nums">0.52</span>{' '}
              balances strong security against natural webcam lighting shifts. You can adjust it live on the Scanner panel or persist it via{' '}
              <code className="font-mono text-xs text-[#CBD5E1]">defaultThreshold</code> in{' '}
              <code className="font-mono text-xs text-[#CBD5E1]">roster.json</code>.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
