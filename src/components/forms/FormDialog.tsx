import { useState, type ReactNode } from 'react';
import { useForm, Controller } from 'react-hook-form';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Alert from '@mui/material/Alert';
import { Icon } from '../common/Icon';
import { errorMessage } from '../../services/apiClient';
import { BusyStatus, Spinner } from '../common/BusyIndicator';

export type FormValues = Record<string, string | number | boolean | null>;
export interface Field {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'email' | 'date' | 'password' | 'textarea' | 'select' | 'checkbox';
  required?: boolean;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  hint?: string;
  wide?: boolean;
  maxLength?: number;
  pattern?: { value: RegExp; message: string };
}
export function FormDialog<T = unknown>({
  title,
  description,
  fields,
  initial = {},
  onClose,
  onSubmit,
  onSuccess,
  submitLabel = 'Save changes',
  submitPendingLabel = 'Saving…',
  onFieldChange,
  onAssist,
  assistLabel = 'Draft with AI',
  beforeFields,
  maxWidth = 'sm',
}: {
  title: string;
  description?: string;
  fields: Field[];
  initial?: FormValues;
  onClose: () => void;
  onSubmit: (values: FormValues) => Promise<T>;
  onSuccess?: (result: T) => void;
  submitLabel?: string;
  submitPendingLabel?: string;
  onFieldChange?: (name: string, value: string) => Partial<FormValues> | undefined;
  onAssist?: (values: FormValues) => Promise<Partial<FormValues>>;
  assistLabel?: string;
  beforeFields?: ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg';
}) {
  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ defaultValues: initial });
  const [error, setError] = useState('');
  const [assisting, setAssisting] = useState(false);
  const busy = isSubmitting || assisting;
  return (
    <Dialog
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      fullWidth
      maxWidth={maxWidth}
      aria-labelledby="form-dialog-title"
    >
      <DialogTitle id="form-dialog-title">
        {title}
        <button
          aria-label="Close dialog"
          className="icon-button dialog-close"
          onClick={onClose}
          disabled={busy}
        >
          <Icon name="close" />
        </button>
      </DialogTitle>
      <form
        style={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}
        onSubmit={handleSubmit(async (values) => {
          setError('');
          try {
            const result = await onSubmit(values);
            onClose();
            onSuccess?.(result);
          } catch (e) {
            setError(errorMessage(e));
          }
        })}
      >
        <DialogContent>
          <p className="dialog-description">{description}</p>
          {error && <Alert severity="error">{error}</Alert>}
          {onAssist && (
            <div className="quotation-ai-assist">
              <div>
                <strong>Start from your reviewed project</strong>
                <p>
                  AI drafts the overview and cover message. Fees and approved terms stay under your
                  control. Uses your AI allowance.
                </p>
              </div>
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                aria-busy={assisting}
                onClick={async () => {
                  setError('');
                  setAssisting(true);
                  try {
                    const updates = await onAssist(getValues());
                    for (const [name, value] of Object.entries(updates))
                      if (value !== undefined) setValue(name, value, { shouldDirty: true });
                  } catch (e) {
                    setError(errorMessage(e));
                  } finally {
                    setAssisting(false);
                  }
                }}
              >
                {assisting ? <Spinner /> : <Icon name="sparkle" size={17} />}
                {assisting ? 'Preparing draft…' : assistLabel}
              </button>
            </div>
          )}
          {assisting && (
            <BusyStatus title="AI is preparing your quotation draft">
              Reading reviewed project information and preparing the quotation text. Your draft will
              appear here when it is ready.
            </BusyStatus>
          )}
          {beforeFields}
          <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            <div className="form-grid">
              {fields.map((field) =>
                field.type === 'checkbox' ? (
                  <Controller
                    key={field.name}
                    name={field.name}
                    control={control}
                    render={({ field: f }) => (
                      <FormControlLabel
                        className="field-wide"
                        control={
                          <Checkbox checked={Boolean(f.value)} onChange={(_, v) => f.onChange(v)} />
                        }
                        label={field.label}
                      />
                    )}
                  />
                ) : (
                  <TextField
                    key={field.name}
                    className={field.wide || field.type === 'textarea' ? 'field-wide' : ''}
                    label={field.label}
                    type={
                      field.type === 'textarea' || field.type === 'select'
                        ? 'text'
                        : field.type || 'text'
                    }
                    select={field.type === 'select'}
                    defaultValue={initial[field.name] ?? ''}
                    multiline={field.type === 'textarea'}
                    minRows={field.type === 'textarea' ? 3 : undefined}
                    error={!!errors[field.name]}
                    helperText={errors[field.name]?.message || field.hint}
                    slotProps={{
                      inputLabel: field.type === 'date' ? { shrink: true } : undefined,
                      htmlInput: {
                        maxLength:
                          field.maxLength ??
                          (field.type === 'textarea' ? 10000 : field.type === 'email' ? 254 : 500),
                        step: field.type === 'number' ? 'any' : undefined,
                        min: field.min,
                        max: field.max,
                      },
                    }}
                    {...register(field.name, {
                      onChange: (event) => {
                        const updates = onFieldChange?.(field.name, event.target.value);
                        if (updates)
                          for (const [name, value] of Object.entries(updates))
                            if (value !== undefined) setValue(name, value);
                      },
                      required: field.required ? 'This field is required.' : false,
                      maxLength:
                        field.maxLength === undefined
                          ? undefined
                          : {
                              value: field.maxLength,
                              message: `Use ${field.maxLength} characters or fewer.`,
                            },
                      min:
                        field.min === undefined
                          ? undefined
                          : { value: field.min, message: `Minimum ${field.min}.` },
                      max:
                        field.max === undefined
                          ? undefined
                          : { value: field.max, message: `Maximum ${field.max}.` },
                      ...(field.type === 'number'
                        ? { valueAsNumber: true }
                        : { pattern: field.pattern }),
                      validate: field.required
                        ? (v) =>
                            typeof v !== 'string' ||
                            v.trim().length > 0 ||
                            'This field is required.'
                        : undefined,
                    })}
                  >
                    {field.type === 'select' &&
                      field.options?.map((o) => (
                        <MenuItem key={o.value} value={o.value}>
                          {o.label}
                        </MenuItem>
                      ))}
                  </TextField>
                ),
              )}
            </div>
          </fieldset>
        </DialogContent>
        <DialogActions>
          <button type="button" className="button secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="button" type="submit" disabled={busy} aria-busy={isSubmitting}>
            {isSubmitting ? <Spinner /> : <Icon name="check" size={17} />}
            <span role={isSubmitting ? 'status' : undefined}>
              {isSubmitting ? submitPendingLabel : submitLabel}
            </span>
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
