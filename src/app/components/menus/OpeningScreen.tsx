import Image from "next/image";

/** Keep the first paint independent of the canvas, game modules and webfonts. */
export function OpeningScreen({
  label = "Preparing the gates",
  behindLanding = false,
}: {
  label?: string;
  behindLanding?: boolean;
}) {
  return (
    <div
      className="opening-screen"
      data-behind={behindLanding}
      role="status"
      aria-live="polite"
    >
      <Image
        src="/images/logos/princeton-td-logo.svg"
        alt=""
        width={88}
        height={88}
        priority
      />
      <strong>Princeton</strong>
      <span>Tower Defense</span>
      <div className="opening-track" aria-hidden="true" />
      <small>{label}</small>
      <noscript>Enable JavaScript to play.</noscript>
    </div>
  );
}
