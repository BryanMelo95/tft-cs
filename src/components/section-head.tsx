import Link from "next/link";

export function SectionHead({ title, link, as: H = "h2" }: { title: string; link?: { href: string; label: string }; as?: "h1" | "h2" }) {
  return (
    <div className="mb-3.5 flex flex-wrap items-baseline gap-x-4 gap-y-2">
      <H>{title}</H>
      {link && (
        <Link href={link.href} className="group ms-auto font-semibold underline-offset-4 hover:text-brand hover:underline">
          {link.label}
        </Link>
      )}
    </div>
  );
}
