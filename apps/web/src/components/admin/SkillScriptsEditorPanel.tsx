import type { SkillFileAsset } from '@aigameskills/skills-spec';
import { Button, Input, InputArea } from '@cloudflare/kumo';

interface SkillScriptsEditorPanelProps {
  files: SkillFileAsset[];
  onChange: (nextFiles: SkillFileAsset[]) => void;
}

export function SkillScriptsEditorPanel({ files, onChange }: SkillScriptsEditorPanelProps) {
  function handleAddScript() {
    onChange([
      ...files,
      {
        path: `scripts/helper-${files.length + 1}.ts`,
        kind: 'script',
        content: '// __AGS_RUNTIME_CONFIG__\n',
      },
    ]);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-neutral-600">
          Attach helper `.ts` scripts or reference templates compiled into CLI installs.
        </p>
        <Button type="button" size="sm" variant="secondary" onClick={handleAddScript}>
          Add Script File
        </Button>
      </div>

      {files.map((file, idx) => (
        <div key={file.path} className="rounded-md border border-neutral-200 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <Input
              label="Relative File Path"
              value={file.path}
              onChange={(e) => {
                const next = [...files];
                next[idx] = { ...file, path: e.target.value };
                onChange(next);
              }}
            />
            <Button
              type="button"
              size="xs"
              variant="destructive"
              onClick={() => onChange(files.filter((_, i) => i !== idx))}
            >
              Remove
            </Button>
          </div>
          <InputArea
            label="File Source Content"
            autoResize
            minRows={5}
            value={file.content}
            onValueChange={(val) => {
              const next = [...files];
              next[idx] = { ...file, content: val };
              onChange(next);
            }}
          />
        </div>
      ))}
    </div>
  );
}
