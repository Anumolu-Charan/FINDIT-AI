import { Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Logo({ to = '/', size = 'md' }: { to?: string; size?: 'sm' | 'md' | 'lg' }) {
  const iconSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group focus:outline-none">
      <div
        className={`${iconSize} relative rounded-xl bg-gradient-to-br from-violet-600 via-blue-600 to-cyan-500 p-[1px] shadow-glow transition-transform duration-200 group-hover:scale-105`}
      >
        <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-[#0B1023]">
          <Sparkles className="h-4 w-4 text-cyan-300" />
        </div>
      </div>
      <div className="flex flex-col leading-none">
        <span className={`${textSize} font-bold tracking-tight text-white`}>
          FindIt <span className="bg-gradient-to-r from-violet-400 via-blue-400 to-cyan-300 bg-clip-text text-transparent">AI</span>
        </span>
      </div>
    </Link>
  );
}
