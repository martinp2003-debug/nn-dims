import type { PresetInfo } from '@/presets'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Tex } from './Tex'

export function ModelFormulaDialog({ model: { preset, idea }, open, onOpenChange }: { model: PresetInfo; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sketch-pop max-h-[85dvh] overflow-y-auto sm:max-w-lg" data-testid="model-formula">
        <DialogTitle className="pr-8 font-hand text-xl">{idea.formula === 'loss' ? 'Training loss' : 'How it works'}</DialogTitle>
        <DialogDescription>{idea.headline}</DialogDescription>
        <div className="overflow-x-auto pb-1 text-[15px]"><Tex tex={preset.objective} /></div>
        <dl className="space-y-1.5">
          {idea.terms.map((t) => (
            <div key={t.tex}>
              <dt className="overflow-x-auto"><Tex tex={t.tex} /></dt>
              <dd className="max-w-[46rem] leading-snug text-muted-foreground">{t.meaning}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  )
}
