import { Activity } from 'lucide-react';

interface BrandLogoProps {
  size?: 'sm' | 'lg';
  showIcon?: boolean;
}

/** Marca oficial NURSΛ+ CARE — usar em todas as telas. */
export function BrandLogo({ size = 'sm', showIcon = false }: BrandLogoProps) {
  if (size === 'lg') {
    return (
      <div className="text-center">
        {showIcon && (
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 neon-glow">
            <Activity className="h-8 w-8 text-primary" />
          </div>
        )}
        <h1 className="font-display text-3xl font-bold tracking-tight">
          NURSΛ<span className="text-primary">+</span>{' '}
          <span className="font-semibold text-foreground/80">CARE</span>
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">Gestão de Cuidados Domiciliares</p>
      </div>
    );
  }
  return (
    <span className="font-display text-lg font-bold tracking-tight">
      NURSΛ<span className="text-primary">+</span>{' '}
      <span className="text-sm font-semibold text-foreground/70">CARE</span>
    </span>
  );
}
