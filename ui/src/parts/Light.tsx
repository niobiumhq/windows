import { AnimatePresence, motion } from "motion/react";
import { useRef } from "react";

const W = 64;
const H = 40;

/**
 * The light a picture throws on the wall behind it. The picture is drawn at the
 * size of a stamp and stretched, so the glow costs one tiny texture and only
 * moves when the picture changes.
 */
export function Light({ url, className = "" }: { url?: string; className?: string }) {
  return (
    <div className={`light ${className}`} aria-hidden>
      <AnimatePresence>
        {url && (
          <motion.div key={url.length + url.slice(-64)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }}>
            <Stamp url={url} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Stamp({ url }: { url: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const draw = (img: HTMLImageElement) => {
    const c = ref.current;
    const x = c?.getContext("2d", { willReadFrequently: true });
    if (!c || !x) return;
    // Blurred once, here. A blur in CSS would be worked out again for every frame.
    x.filter = "blur(4px)";
    x.drawImage(img, -6, -4, W + 12, H + 8);
    // How pale the picture is, from 0 to 1. A white page must not turn a dark room into fog.
    const d = x.getImageData(0, 0, W, H).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1;
    c.style.setProperty("--pale", (sum / (d.length / 4) / 255).toFixed(2));
  };
  return (
    <>
      <canvas ref={ref} width={W} height={H} />
      <img src={url} alt="" hidden onLoad={(e) => draw(e.currentTarget)} />
    </>
  );
}
