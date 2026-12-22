import { FormDialog } from '../forms/FormDialog';
export function ConfirmDialog({
  title,
  description,
  onClose,
  onConfirm,
}: {
  title: string;
  description: string;
  onClose: () => void;
  onConfirm: () => Promise<unknown>;
}) {
  return (
    <FormDialog
      title={title}
      description={description}
      fields={[{ name: 'confirmed', label: 'I understand and want to continue', type: 'checkbox' }]}
      onClose={onClose}
      submitLabel="Confirm"
      onSubmit={async (v) => {
        if (!v.confirmed) throw new Error('Confirm to continue.');
        return onConfirm();
      }}
    />
  );
}
