/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GameCanvas } from './components/GameCanvas';

export default function App() {
  return (
    <div className="fixed inset-0 w-full h-full bg-black flex items-center justify-center overflow-hidden selection:bg-none">
      <div className="w-full h-full max-w-5xl max-h-[600px] relative shadow-2xl border-4 border-gray-900 overflow-hidden">
        <GameCanvas />
      </div>
    </div>
  );
}

