"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigation } from "@/hooks/use-navigation";

interface BreadcrumbsProps {
  className?: string;
  showHome?: boolean;
  maxItems?: number;
}

export function Breadcrumbs({ className, showHome = true, maxItems = 5 }: BreadcrumbsProps) {
  const { getBreadcrumbs } = useNavigation();
  const breadcrumbs = getBreadcrumbs();

  // Filter out home if not wanted, and limit items
  const filteredBreadcrumbs = React.useMemo(() => {
    let items = showHome ? breadcrumbs : breadcrumbs.slice(1);
    
    if (items.length > maxItems) {
      // Keep first, last, and some middle items with ellipsis
      const first = items[0];
      const last = items[items.length - 1];
      const middle = items.slice(-2, -1); // Second to last
      
      return [first, { label: '...', path: '', isActive: false }, ...middle, last];
    }
    
    return items;
  }, [breadcrumbs, showHome, maxItems]);

  if (filteredBreadcrumbs.length <= 1) {
    return null;
  }

  return (
    <nav aria-label="Breadcrumb" className={cn("flex items-center space-x-1 text-responsive-sm", className)}>
      <ol className="flex items-center space-x-1">
        {filteredBreadcrumbs.map((crumb, index) => (
          <li key={`${crumb.path}-${index}`} className="flex items-center">
            {index > 0 && (
              <ChevronRight className="h-4 w-4 text-muted-foreground mx-1" aria-hidden="true" />
            )}
            
            {crumb.label === '...' ? (
              <span className="text-muted-foreground px-1">...</span>
            ) : crumb.isActive ? (
              <span className="text-foreground font-medium px-1 py-0.5 radius-sm" aria-current="page">
                {index === 0 && crumb.label === 'Home' ? (
                  <Home className="h-4 w-4" aria-label="Home" />
                ) : (
                  crumb.label
                )}
              </span>
            ) : (
              <Link
                href={crumb.path}
                className="text-muted-foreground hover:text-foreground interactive px-1 py-0.5 radius-sm focus-ring transition-colors"
              >
                {index === 0 && crumb.label === 'Home' ? (
                  <Home className="h-4 w-4" aria-label="Home" />
                ) : (
                  crumb.label
                )}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

// Compact version for mobile
export function BreadcrumbsCompact({ className }: { className?: string }) {
  const { getBreadcrumbs, goBack, canGoBack } = useNavigation();
  const breadcrumbs = getBreadcrumbs();
  
  if (breadcrumbs.length <= 1) {
    return null;
  }

  const currentCrumb = breadcrumbs[breadcrumbs.length - 1];
  const parentCrumb = breadcrumbs[breadcrumbs.length - 2];

  return (
    <nav aria-label="Breadcrumb" className={cn("flex items-center text-responsive-sm", className)}>
      {canGoBack && parentCrumb && (
        <>
          <button
            onClick={goBack}
            className="text-muted-foreground hover:text-foreground interactive px-1 py-0.5 radius-sm focus-ring transition-colors"
            aria-label={`Go back to ${parentCrumb.label}`}
          >
            {parentCrumb.label}
          </button>
          <ChevronRight className="h-4 w-4 text-muted-foreground mx-1" aria-hidden="true" />
        </>
      )}
      <span className="text-foreground font-medium" aria-current="page">
        {currentCrumb.label}
      </span>
    </nav>
  );
}
