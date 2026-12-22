import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import { queryClient } from './services/apiClient';
import App from './App';
import './theme/workspace.css';
const theme = createTheme({
  palette: { primary: { main: '#7438e9' }, background: { default: '#f7f7fc' } },
  typography: { fontFamily: 'Inter, sans-serif', fontSize: 14 },
  shape: { borderRadius: 10 },
  components: {
    MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
    MuiButton: { styleOverrides: { root: { textTransform: 'none' } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 18 } } },
    MuiDialogTitle: { styleOverrides: { root: { fontWeight: 700, padding: '24px 24px 8px' } } },
    MuiDialogActions: { styleOverrides: { root: { padding: '16px 24px 24px' } } },
    MuiAlert: { styleOverrides: { root: { marginBottom: 16 } } },
  },
});
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  </React.StrictMode>,
);
