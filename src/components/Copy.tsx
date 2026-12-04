import { useState } from 'react';

/** Botón para copiar un dato completo (dirección, ID) sin tener que seleccionarlo. */
export function Copy({ value, label = 'Copiar' }: { value: string; label?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      // sin permiso de portapapeles: el dato sigue visible para copiarlo a mano
    }
  };
  return (
    <button type="button" className="copy" onClick={copy} aria-label={`${label}: ${value}`}>
      {done ? 'Copiado' : label}
    </button>
  );
}
