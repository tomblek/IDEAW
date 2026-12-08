import type { SVGProps } from 'react';

type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & { size?: number };

function Icon({ size = 14, children, ...rest }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const PlayIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 2.5v11l9-5.5z" />
  </Icon>
);
export const StopIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="3" width="10" height="10" rx="1.5" />
  </Icon>
);
export const PlusIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M7 2h2v5h5v2H9v5H7V9H2V7h5z" />
  </Icon>
);
export const CloseIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3.4 2 8 6.6 12.6 2 14 3.4 9.4 8l4.6 4.6-1.4 1.4L8 9.4 3.4 14 2 12.6 6.6 8 2 3.4z" />
  </Icon>
);
export const MetronomeIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 1h4l3 13H3zm1.3 2L5.2 12h5.6L8.7 3z M7.4 5h1.2v5H7.4z" fillRule="evenodd" />
  </Icon>
);
export const UndoIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 3 1.5 7 6 11V8.3c3.3 0 5.2 1 6.5 3.7C12.2 8.6 10 5.8 6 5.7z" />
  </Icon>
);
export const RedoIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 3l4.5 4L10 11V8.3c-3.3 0-5.2 1-6.5 3.7C3.8 8.6 6 5.8 10 5.7z" />
  </Icon>
);
