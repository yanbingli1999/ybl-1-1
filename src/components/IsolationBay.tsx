import { useState } from 'react'
import { useGameStore } from '@/store/useGameStore'
import { getBreed } from '@/data/gameData'
import { ShieldAlert, X, ArrowRight, AlertTriangle, Lock, Unlock } from 'lucide-react'

export default function IsolationBay() {
  const cases = useGameStore(s => s.cases)
  const moveToIsolation = useGameStore(s => s.moveToIsolation)
  const removeFromIsolation = useGameStore(s => s.removeFromIsolation)
  const selectCase = useGameStore(s => s.selectCase)
  const quarantineSlots = useGameStore(s => s.quarantineSlots)
  const dragCaseId = useGameStore(s => s.dragCaseId)
  const endDrag = useGameStore(s => s.endDrag)
  const advanceRound = useGameStore(s => s.advanceRound)
  const events = useGameStore(s => s.events)
  const currentRound = useGameStore(s => s.currentRound)

  const [isDragOver, setIsDragOver] = useState(false)

  const isolatedCases = cases.filter(c => c.isIsolated)
  const emptySlots = quarantineSlots - isolatedCases.length

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setIsDragOver(true)
  }

  function handleDragLeave() {
    setIsDragOver(false)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setIsDragOver(false)
    const caseId = e.dataTransfer.getData('text/plain')
    if (caseId) {
      moveToIsolation(caseId)
    }
    endDrag()
  }

  function handleQuickIsolate() {
    const highRiskWaiting = cases.find(c => c.isHighRisk && !c.isIsolated && c.status === 'waiting')
    if (highRiskWaiting) {
      moveToIsolation(highRiskWaiting.id)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          relative rounded-xl border-2 border-dashed p-4 transition-all duration-300
          ${isDragOver
            ? 'border-purple-400 bg-purple-900/30 shadow-[0_0_30px_rgba(168,85,247,0.2)]'
            : 'border-gray-700/50 bg-gray-900/30 hover:border-purple-800/50'
          }
          ${dragCaseId ? 'animate-pulse-slow' : ''}
        `}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-purple-400" />
            <h3 className="font-display text-xs tracking-widest text-purple-400 uppercase">
              隔离舱
            </h3>
          </div>
          <div className="flex items-center gap-1 text-[10px] text-gray-500">
            {isolatedCases.map((_, i) => (
              <Lock key={i} className="w-3 h-3 text-purple-500" />
            ))}
            {Array.from({ length: emptySlots }).map((_, i) => (
              <Unlock key={`empty-${i}`} className="w-3 h-3 text-gray-700" />
            ))}
          </div>
        </div>

        {isolatedCases.length === 0 ? (
          <div className="text-center py-6">
            <ShieldAlert className={`w-8 h-8 mx-auto mb-2 ${isDragOver ? 'text-purple-400 animate-bounce' : 'text-gray-700'}`} />
            <p className="text-xs text-gray-500">
              {isDragOver ? '松开以放入隔离舱' : '拖拽传染性病例到此隔离'}
            </p>
            <p className="text-[10px] text-gray-600 mt-1">
              容量: {isolatedCases.length}/{quarantineSlots}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {isolatedCases.map(c => {
              const breed = getBreed(c.breedId)
              return (
                <div
                  key={c.id}
                  className="flex items-center gap-2 p-2 rounded-lg bg-purple-900/20 border border-purple-800/40 group"
                >
                  <div className="quarantine-glow">
                    <span className="text-xl">{breed?.emoji}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-gray-200 font-medium truncate">
                      {c.petName}
                    </div>
                    <div className="text-[10px] text-purple-400">
                      {breed?.name} · 已隔离
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        removeFromIsolation(c.id)
                        selectCase(c.id)
                      }}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-purple-800/30 text-purple-400 hover:text-purple-300"
                      title="移出隔离并接诊"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => removeFromIsolation(c.id)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-red-900/30 text-gray-500 hover:text-red-400"
                      title="移出隔离"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {emptySlots > 0 && (
          <button
            onClick={handleQuickIsolate}
            className="mt-3 w-full text-[10px] text-purple-400 hover:text-purple-300 bg-purple-900/20 hover:bg-purple-900/40 border border-purple-800/30 rounded py-1.5 transition-colors"
          >
            ⚡ 快速隔离最高风险病例
          </button>
        )}
      </div>

      <div className="rounded-xl border border-cyan-800/30 bg-gray-900/30 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-xs tracking-widest text-cyan-400 uppercase">
            回合控制
          </h3>
          <span className="text-[10px] text-yellow-400 bg-yellow-900/30 px-2 py-0.5 rounded-full">
            R{currentRound}
          </span>
        </div>
        <button
          onClick={advanceRound}
          className="w-full py-2 rounded-lg bg-gradient-to-r from-cyan-900/50 to-purple-900/50 border border-cyan-700/30 hover:border-cyan-600/50 text-cyan-300 hover:text-cyan-200 text-sm font-medium transition-all hover:shadow-[0_0_15px_rgba(0,212,255,0.15)]"
        >
          ▶ 推进下一回合
        </button>
        <p className="text-[10px] text-gray-500 mt-2 text-center">
          每回合未隔离的传染病例可能扩散
        </p>
      </div>

      <div className="rounded-xl border border-gray-800/50 bg-gray-900/20 p-3 max-h-60 overflow-y-auto">
        <h3 className="font-display text-[10px] tracking-widest text-gray-500 uppercase mb-2">
          📋 事件日志
        </h3>
        <div className="space-y-1.5">
          {events.length === 0 ? (
            <p className="text-[10px] text-gray-600 text-center py-2">暂无事件</p>
          ) : (
            events.slice(0, 10).map(evt => (
              <div
                key={evt.id}
                className={`text-[10px] px-2 py-1 rounded event-log-item ${
                  evt.type === 'cured' ? 'bg-green-900/20 text-green-400 border-l-2 border-green-600' :
                  evt.type === 'isolate' ? 'bg-purple-900/20 text-purple-400 border-l-2 border-purple-600' :
                  evt.type === 'reputation_loss' ? 'bg-red-900/20 text-red-400 border-l-2 border-red-600' :
                  evt.type === 'new_symptom' ? 'bg-yellow-900/20 text-yellow-400 border-l-2 border-yellow-600' :
                  'bg-gray-800/30 text-gray-400 border-l-2 border-gray-700'
                }`}
              >
                <span className="text-gray-600 mr-1">[R{evt.round}]</span>
                {evt.type === 'reputation_loss' && <AlertTriangle className="w-2.5 h-2.5 inline mr-1" />}
                {evt.message}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
