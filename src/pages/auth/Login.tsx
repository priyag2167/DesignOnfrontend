import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import Alert from '@mui/material/Alert';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import { Logo, Icon } from '../../components/common/Icon';
import { login, errorMessage } from '../../services/apiClient';
import { useSession } from '../../store/session';

const schema = z.object({
  email: z.email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
  // code: z.string().max(100).optional(),
});
export default function Login() {
  const user = useSession((s) => s.user);
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const [help, setHelp] = useState(false);
  const [error, setError] = useState('');
  // const [useCode, setUseCode] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  if (user) return <Navigate to="/" replace />;
  return (
    <div className="auth-page">
      <section className="auth-story">
        <Logo />
        <div className="auth-story-copy">
          <span className="hero-kicker">
            <Icon name="sparkle" size={15} /> A CLEARER WAY TO QUOTE
          </span>
          <h1>
            Designed for precision.
            <br />
            <span>Built around you.</span>
          </h1>
          <p>
            Bring your documents, design expertise and pricing together. Turn your next enquiry into
            a confident quotation.
          </p>
          <div className="auth-illustration">
            <div className="blueprint-grid" />
            <svg viewBox="0 0 400 240" fill="none" aria-hidden="true">
              <path d="m200 30 116 64v98l-116 46L84 174V76z" stroke="#916cdb" />
              <path
                d="m200 30-6 147 122 15M194 177 84 76m110 101 6 61M84 174l110 3"
                stroke="#916cdb"
              />
              <path
                d="m137 74 57 32 57-26M135 103l59 32 57-26M134 132l60 32 57-26M137 74l-3 58m117-52v58"
                stroke="#d3baf9"
                strokeWidth="3"
              />
              <path d="m208 68 35 19-1 32-35-18z" fill="#9d75ec" fillOpacity=".3" />
              <path d="m106 151 52 29 1 25-52-29z" fill="#9d75ec" fillOpacity=".3" />
            </svg>
            <div className="floating-review">
              <span className="icon-tile green">
                <Icon name="check" />
              </span>
              <div>
                <strong>Every decision, traceable.</strong>
                <small>From source document to final fee</small>
              </div>
            </div>
            <div className="floating-quote">
              <Icon name="quotes" />
              <span>
                One project.
                <br />
                <strong>Two considered options.</strong>
              </span>
              <span className="mini-platform">
                Revit <br />
                AutoCAD
              </span>
            </div>
          </div>
        </div>
        <div className="auth-benefits">
          <span>
            <Icon name="documents" /> Review with context
          </span>
          <span>
            <Icon name="pricing" /> Price independently
          </span>
          <span>
            <Icon name="approvals" /> Approve with confidence
          </span>
        </div>
        <p className="auth-story-footer">THE WORKSPACE FOR WET FIRE DESIGN PROFESSIONALS</p>
      </section>
      <section className="auth-form-section">
        <div className="auth-top-link">
          <span>Need workspace access?</span>
          <button className="text-button" onClick={() => setHelp(true)}>
            Contact your administrator <Icon name="arrow" size={15} />
          </button>
        </div>
        <div className="login-card">
          <div className="login-emblem">
            <Icon name="approvals" size={30} />
          </div>
          <span className="eyebrow">YOUR DESIGN WORKSPACE</span>
          <h2>Welcome back.</h2>
          <p>A great quotation starts with a clear view.</p>
          <form
            onSubmit={handleSubmit(async (values) => {
              setError('');
              try {
                await login(values.email, values.password /* , values.code */);
                navigate('/');
              } catch (e) {
                setError(errorMessage(e));
                // if (errorMessage(e).toLowerCase().includes('authenticator')) setUseCode(true);
              }
            })}
          >
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Email address"
              autoComplete="username"
              type="email"
              error={!!errors.email}
              helperText={errors.email?.message}
              {...register('email')}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Icon name="email" size={18} />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <TextField
              label="Password"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              error={!!errors.password}
              helperText={errors.password?.message}
              {...register('password')}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Icon name="lock" size={18} />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={show ? 'Hide password' : 'Show password'}
                        onClick={() => setShow(!show)}
                      >
                        <Icon name="eye" size={18} />
                      </button>
                    </InputAdornment>
                  ),
                },
              }}
            />
            <div className="login-helper">
              <span>
                <Icon name="lock" size={13} /> Private, secure workspace
              </span>
              <button type="button" className="text-button" onClick={() => setHelp(true)}>
                Forgot password?
              </button>
            </div>
            {/* {useCode ? (
              <TextField
                label="Authenticator or recovery code"
                autoComplete="one-time-code"
                {...register('code')}
              />
            ) : (
              <button className="text-button" type="button" onClick={() => setUseCode(true)}>
                Use authenticator verification
              </button>
            )} */}
            <button className="button login-submit" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in…' : 'Sign in to your workspace'}
              <Icon name="arrow" size={18} />
            </button>
          </form>
          <div className="login-rule" />
          <div className="login-note">
            <Icon name="info" size={17} />
            <span>
              Your administrator manages workspace access.
              <br />
              Use the account assigned to you.
            </span>
          </div>
        </div>
        <div className="auth-bottom">
          <span>Design On · Quotation workspace</span>
          <span>
            <Icon name="approvals" size={14} /> Human review at every step
          </span>
        </div>
      </section>
      <Dialog open={help} onClose={() => setHelp(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Access your workspace</DialogTitle>
        <DialogContent>
          <p>
            Ask your workspace administrator to create your account or reset your password. Password
            reset emails are available once an email provider is connected.
          </p>
          <p>
            For this local setup, the generated sign-in details are in{' '}
            <code>.artifacts/local-access.json</code>.
          </p>
          <button className="button" onClick={() => setHelp(false)}>
            Got it
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
