import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let parsedMessage = error.message || 'เกิดข้อผิดพลาดที่ไม่คาดคิด';
    try {
      const json = JSON.parse(error.message);
      if (json && typeof json.error === 'string') {
        parsedMessage = json.error;
      }
    } catch {
      // Keep original message
    }
    return {
      hasError: true,
      message: parsedMessage,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, errorInfo);
  }

  private handleReload = (): void => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F8F9] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E0E7EB] rounded-lg p-8">
            <h1 className="text-xl font-semibold text-[#0F212B]">ไม่สามารถดำเนินการต่อได้</h1>
            <p className="mt-2 text-sm text-[#4E616D] leading-relaxed">
              ระบบพบข้อผิดพลาดในการเชื่อมต่อหรือสิทธิ์การเข้าถึงข้อมูล กรุณารีโหลดหน้าเว็บหรือเข้าสู่ระบบใหม่อีกครั้ง
            </p>
            <div className="mt-4 p-3 bg-[#F6F8F9] border border-[#E0E7EB] rounded text-xs font-mono text-[#4E616D] break-words">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-6 px-4 py-2 text-sm font-medium text-white bg-[#0F6A6E] rounded-md hover:bg-[#0B5255] transition-colors cursor-pointer"
            >
              รีโหลดหน้าจอ
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
