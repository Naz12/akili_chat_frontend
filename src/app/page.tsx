import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col">
      <section className="container-mobile mx-auto flex flex-1 flex-col items-center justify-center mobile-gap mobile-padding py-12 sm:py-24 text-center">
        <h1 className="text-responsive-3xl">Chat with Akili</h1>
        <p className="max-w-2xl text-balance text-responsive-lg text-muted-foreground">
          A clean, modern ChatGPT-style UI built with Next.js, Tailwind CSS, and shadcn/ui.
        </p>
        <div className="flex flex-col items-center mobile-gap sm:flex-row">
          <Link
            href="/chat"
            className="text-button-md inline-flex touch-target items-center justify-center bg-gradient-primary text-white px-6 elevation-lg interactive-button radius-lg mobile-focus animate-fade-in"
            style={{animationDelay: '0.1s'}}
          >
            Start chatting
          </Link>
          <a
            href="https://nextjs.org"
            target="_blank"
            rel="noreferrer"
            className="text-button-md inline-flex touch-target items-center justify-center border border-border px-6 bg-primary-subtle interactive-button radius-lg mobile-focus animate-fade-in"
            style={{animationDelay: '0.2s'}}
          >
            Learn more
          </a>
        </div>
      </section>
    </main>
  );
}
