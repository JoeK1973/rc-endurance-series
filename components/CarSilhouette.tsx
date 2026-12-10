type CarSilhouetteProps = {
  /** The team's racing class name, e.g. "GT12", "GT3", "LMP", "Hypercar". */
  className?: string | null;
  /** Width in pixels; height follows the drawing. */
  width?: number;
  title?: string;
};

/** Prototype classes get the Hypercar shape; everything else gets the GT3 shape. */
export function isPrototypeClass(className?: string | null) {
  return /lmp|hypercar|prototype|lmh|lmdh|dpi/i.test(className || "");
}

const CARS = {
  gt3: { src: "/cars/gt3.png", ratio: "457 / 163", label: "GT3 car silhouette" },
  hypercar: { src: "/cars/hypercar.png", ratio: "438 / 124", label: "Le Mans Hypercar silhouette" },
};

/**
 * A GT3 or Le Mans Hypercar silhouette. The image is used as a mask and
 * filled with the page's text colour, so it shows white on the dark theme
 * and dark on the light theme, on whatever background it sits on.
 */
export default function CarSilhouette({ className, width = 120, title }: CarSilhouetteProps) {
  const car = isPrototypeClass(className) ? CARS.hypercar : CARS.gt3;
  return (
    <span
      className="carSilhouette"
      role="img"
      aria-label={title || car.label}
      style={{
        width,
        aspectRatio: car.ratio,
        WebkitMaskImage: `url(${car.src})`,
        maskImage: `url(${car.src})`,
      }}
    />
  );
}
