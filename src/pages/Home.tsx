import CaseQueue from '@/components/CaseQueue'
import SymptomCard from '@/components/SymptomCard'
import TreatmentPanel from '@/components/TreatmentPanel'
import AccidentOverlay from '@/components/AccidentOverlay'
import EquipmentPanel from '@/components/EquipmentPanel'
import PlayerProgress from '@/components/PlayerProgress'
import DiagnosisResult from '@/components/DiagnosisResult'
import IsolationBay from '@/components/IsolationBay'
import { useGameStore } from '@/store/useGameStore'
import { getBreed } from '@/data/gameData'
import { Cross, Zap, FlaskConical, Bug } from 'lucide-react'

export default function Home() {
  const activeCaseId = useGameStore(s => s.activeCaseId)
  const cases = useGameStore(s => s.cases)
  const generateNewCase = useGameStore(s => s.generateNewCase)
  const loadTestCases = useGameStore(s => s.loadTestCases)
  const resetGame = useGameStore(s => s.resetGame)
  const currentRound = useGameStore(s => s.currentRound)
  const player = useGameStore(s => s.player)

  const activeCase = cases.find(c => c.id === activeCaseId)
  const breed = activeCase ? getBreed(activeCase.breedId) : null

  const highRiskCount = cases.filter(c => c.isHighRisk && !c.isIsolated && c.status !== 'cured' && c.status !== 'accident').length
  const isolatedCount = cases.filter(c => c.isIsolated).length

  return (
    <div className="h-screen w-screen bg-deep-space text-gray-100 overflow-hidden flex flex-col">
      <header className="flex items-center justify-between px-6 py-3 border-b border-cyan-900/30 bg-gray-950/80 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Cross className="w-5 h-5 text-cyan-400" />
            <h1 className="font-display text-lg tracking-widest text-cyan-300">
              外星宠物诊所
            </h1>
          </div>
          <span className="text-[10px] text-gray-600 hidden sm:inline">
            ALIEN PET CLINIC v2.7
          </span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-purple-900/40 border border-purple-700/30 text-purple-300 text-[10px] font-display tracking-wider">
            <Bug className="w-3 h-3" />
            传染隔离日
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-3 text-[10px]">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-yellow-900/30 border border-yellow-800/30 text-yellow-400">
              回合 {currentRound}
            </span>
            {highRiskCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-900/40 border border-red-800/30 text-red-400 animate-pulse">
                ⚠ {highRiskCount} 个高风险未隔离
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-purple-900/30 border border-purple-800/30 text-purple-400">
              🛡 {isolatedCount}/3 隔离舱
            </span>
            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded border ${
              player.reputation >= 60 ? 'bg-green-900/30 border-green-800/30 text-green-400' :
              player.reputation >= 30 ? 'bg-yellow-900/30 border-yellow-800/30 text-yellow-400' :
              'bg-red-900/30 border-red-800/30 text-red-400'
            }`}>
              声誉 {player.reputation}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span>在线</span>
          </div>
          <button
            onClick={loadTestCases}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-900/30 border border-purple-700/30 text-purple-400 text-xs hover:bg-purple-900/50 transition-colors"
          >
            <FlaskConical className="w-3 h-3" />
            测试病例
          </button>
          <button
            onClick={generateNewCase}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-900/30 border border-cyan-700/30 text-cyan-400 text-xs hover:bg-cyan-900/50 transition-colors"
          >
            <Zap className="w-3 h-3" />
            新病例
          </button>
          <button
            onClick={resetGame}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-900/30 border border-red-700/30 text-red-400 text-xs hover:bg-red-900/50 transition-colors"
          >
            重置游戏
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <aside className="w-64 flex-shrink-0 border-r border-cyan-900/30 bg-gray-950/40">
          <CaseQueue />
        </aside>

        <main className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4">
            <div className="max-w-2xl mx-auto space-y-4">
              {activeCase ? (
                <>
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-3xl">{breed?.emoji}</span>
                    <div>
                      <h2 className="font-display text-lg text-cyan-200 tracking-wide">
                        {activeCase.petName} — {breed?.name}
                      </h2>
                      <p className="text-xs text-gray-500">病例 #{activeCase.id.slice(-6)}</p>
                    </div>
                    {activeCase.isHighRisk && (
                      <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-900/50 border border-red-700/30 text-red-300 text-[10px] font-semibold">
                        ⚠ 高传染风险
                      </span>
                    )}
                    {activeCase.infectious && activeCase.latencyRounds > 0 && (
                      <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-900/40 border border-yellow-700/30 text-yellow-300 text-[10px]">
                        潜伏期 {activeCase.latencyRounds} 回合
                      </span>
                    )}
                  </div>
                  <SymptomCard />
                  <TreatmentPanel />
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-[60vh] text-center">
                  <div className="relative mb-6">
                    <span className="text-8xl block animate-pet-idle">🟢</span>
                    <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-20 h-3 bg-green-500/20 rounded-full blur-md" />
                  </div>
                  <h2 className="font-display text-xl text-gray-500 tracking-wider mb-2">
                    等待接诊
                  </h2>
                  <p className="text-sm text-gray-600 max-w-xs">
                    从左侧病例队列中选择一个外星宠物开始诊断治疗
                  </p>
                  <div className="mt-6 flex items-center gap-4 text-xs text-gray-700">
                    <span>📋 查看症状</span>
                    <span>→</span>
                    <span>🔍 检查诊断</span>
                    <span>→</span>
                    <span>💊 治疗处理</span>
                  </div>
                  <div className="mt-8 p-4 rounded-xl bg-purple-900/20 border border-purple-800/30 max-w-sm">
                    <p className="text-xs text-purple-300 font-semibold mb-2">🦠 传染隔离日规则</p>
                    <ul className="text-[10px] text-gray-400 space-y-1.5 text-left">
                      <li>• 传染性病例有<span className="text-yellow-400">潜伏回合</span>，过后开始<span className="text-red-400">邻近传染</span></li>
                      <li>• 拖拽<span className="text-purple-400">高风险病例</span>到右侧隔离舱可阻止传染</li>
                      <li>• <span className="text-red-400">未隔离高风险</span>病例每回合扣 5 点声誉</li>
                      <li>• 治愈<span className="text-green-400">传染病</span>可获得额外声誉奖励</li>
                      <li>• 点击「推进下一回合」观察传染扩散</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>

        <aside className="w-64 flex-shrink-0 border-l border-cyan-900/30 bg-gray-950/40 p-4 space-y-4 overflow-y-auto">
          <PlayerProgress />
          <div className="border-t border-gray-800/50 pt-4">
            <IsolationBay />
          </div>
          <div className="border-t border-gray-800/50 pt-4">
            <EquipmentPanel />
          </div>
        </aside>
      </div>

      <AccidentOverlay />
      <DiagnosisResult />
    </div>
  )
}
