import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Terjadi kesalahan pada aplikasi.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      let friendlyMessage = 'Terjadi gangguan saat memproses permintaan Anda. Silakan muat ulang halaman.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && typeof parsed.error === 'string') {
          if (parsed.error.toLowerCase().includes('permission')) {
            friendlyMessage = 'Akses ditolak oleh sistem keamanan database. Pastikan Anda menggunakan akun yang berwenang.';
          } else if (parsed.error.toLowerCase().includes('quota')) {
            friendlyMessage = 'Kuota harian database tercapai. Silakan coba kembali esok hari.';
          }
        }
      } catch {
        // Keep friendly default
      }

      return (
        <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-md bg-white border border-stone-200 rounded-xl p-8 text-center">
            <div className="mx-auto w-11 h-11 rounded-full bg-red-50 text-red-700 flex items-center justify-center mb-4">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 className="font-serif text-xl font-semibold text-stone-900 mb-2">
              Terjadi Kendala Sistem
            </h2>
            <p className="text-sm text-stone-600 leading-relaxed mb-6">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162D4C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Coba Lagi
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
