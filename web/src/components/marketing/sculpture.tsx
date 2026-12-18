import Image from "next/image";

export function Sculpture({
  name,
  className,
}: {
  name: string;
  className: string;
}) {
  return (
    <Image
      unoptimized
      aria-hidden
      alt=""
      width={640}
      height={640}
      src={`/sculptures/${name}.webp`}
      className={`pay-sculpture ${className}`}
    />
  );
}
