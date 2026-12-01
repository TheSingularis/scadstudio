import { Component, type ErrorInfo, type ReactNode } from 'react';

// Safety net for the React tree (the gag-trophy crash report, 2026-11-25):
// an exception while rendering a component used to unmount the whole app
// and leave an empty window. A boundary catches it, logs it, and shows what
// went wrong in place of the part that failed, with a way to try again.
//
// `resetKey`: when it changes, a boundary that caught an error tries its
// children again (e.g. the viewport, once the next render brings new
// meshes).

interface Props {
  /** What failed, for the message ("The 3D view", "ScadStudio"). */
  label: string;
  children: ReactNode;
  resetKey?: unknown;
  /** Extra action next to "Try again" (the top-level boundary offers Reload). */
  onReload?: () => void;
}

interface State {
  error: Error | null;
  resetKey: unknown;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    if (props.resetKey !== state.resetKey) return { resetKey: props.resetKey, error: null };
    return null;
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[scadstudio] ${this.props.label} crashed`, error, info.componentStack);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div role="alert" className="ui-crash">
        <strong className="ui-crash__title">{this.props.label} hit an error and stopped.</strong>
        <span>The rest of ScadStudio is still running, and your file on disk is unchanged.</span>
        <code className="ui-crash__message">{error.message}</code>
        <div className="ui-crash__actions">
          <button className="ui-btn ui-btn--primary" onClick={() => this.setState({ error: null })}>
            Try again
          </button>
          {this.props.onReload && (
            <button className="ui-btn ui-btn--secondary" onClick={this.props.onReload}>
              Reload window
            </button>
          )}
        </div>
      </div>
    );
  }
}
