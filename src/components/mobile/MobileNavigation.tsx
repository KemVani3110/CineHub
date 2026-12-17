"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { createContext, forwardRef, useContext, useMemo, type ComponentProps } from "react";
import { mobilePath } from "@/lib/mobile-path";

export const MobileNavigation = createContext(false);

export function useMobileLayout() {
  return useContext(MobileNavigation);
}

export function useMobileHref() {
  return useMobileLayout() ? mobilePath : unchanged;
}

function unchanged(href: string) {
  return href;
}

export function useAppRouter() {
  const router = useRouter();
  const href = useMobileHref();
  return useMemo(() => href === unchanged ? router : {
    ...router,
    push: (path, options) => router.push(href(path), options),
    replace: (path, options) => router.replace(href(path), options),
    prefetch: (path, options) => router.prefetch(href(path), options),
  }, [href, router]);
}

const Link = forwardRef<HTMLAnchorElement, ComponentProps<typeof NextLink>>(
  function Link({ href, ...props }, ref) {
    const resolve = useMobileHref();
    return <NextLink {...props} ref={ref} href={typeof href === "string" ? resolve(href) : href} />;
  },
);

export default Link;
