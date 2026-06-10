import { create } from 'zustand'
import {
  type PetCase,
  type Player,
  type Equipment,
  type GamePhase,
  type DiagnosisResult,
  type ActionType,
  type AccidentType,
  initialEquipment,
  generatePetCase,
  generateInitialCases,
  generateTestCases,
  getDisease,
  getMedicine,
  getRandomSpreadSymptom,
} from '@/data/gameData'

export interface ContagionEvent {
  id: string
  round: number
  type: 'spread' | 'new_symptom' | 'reputation_loss' | 'cured' | 'isolate'
  caseId: string
  petName: string
  message: string
  timestamp: number
}

interface GameState {
  cases: PetCase[]
  activeCaseId: string | null
  player: Player
  equipment: Equipment[]
  gamePhase: GamePhase
  accidentType: AccidentType | null
  diagnosisResult: DiagnosisResult | null
  actionCooldowns: Record<ActionType, number>
  selectedMedicineId: string | null
  showMedicineSelector: boolean
  pendingAction: 'medicate' | 'inject' | 'feed' | null

  currentRound: number
  dragCaseId: string | null
  events: ContagionEvent[]
  quarantineSlots: number
  isQuarantineDay: boolean

  selectCase: (id: string) => void
  examine: () => void
  medicate: () => void
  inject: () => void
  feed: () => void
  isolate: () => void
  selectMedicine: (id: string) => void
  cancelMedicineSelect: () => void
  performTreatment: (action: ActionType, medicineId?: string | null) => void
  repairEquipment: (id: string) => void
  dismissResult: () => void
  dismissAccident: () => void
  generateNewCase: () => void
  loadTestCases: () => void
  resetGame: () => void

  startDrag: (caseId: string) => void
  endDrag: () => void
  moveToIsolation: (caseId: string) => void
  removeFromIsolation: (caseId: string) => void
  advanceRound: () => void
  addEvent: (event: Omit<ContagionEvent, 'id' | 'timestamp'>) => void
  clearEvents: () => void
}

const initialPlayer: Player = {
  coins: 200,
  level: 1,
  exp: 0,
  cured: 0,
  misdiagnosed: 0,
  totalIncome: 0,
  reputation: 100,
}

const expPerLevel = 100
const MAX_QUARANTINE_SLOTS = 3

function getCoinsForUrgency(urgency: PetCase['urgency']): number {
  switch (urgency) {
    case 'low': return 30
    case 'medium': return 50
    case 'high': return 80
  }
}

function getPenaltyForAccident(urgency: PetCase['urgency']): number {
  switch (urgency) {
    case 'low': return 20
    case 'medium': return 35
    case 'high': return 60
  }
}

function getActionLabel(action: ActionType): string {
  switch (action) {
    case 'examine': return '检查'
    case 'medicate': return '用药'
    case 'inject': return '打针'
    case 'feed': return '喂食'
    case 'isolate': return '隔离'
  }
}

export const useGameStore = create<GameState>((set, get) => ({
  cases: generateInitialCases(5),
  activeCaseId: null,
  player: { ...initialPlayer },
  equipment: initialEquipment.map(e => ({ ...e })),
  gamePhase: 'idle',
  accidentType: null,
  diagnosisResult: null,
  actionCooldowns: {
    examine: 0,
    medicate: 0,
    inject: 0,
    feed: 0,
    isolate: 0,
  },
  selectedMedicineId: null,
  showMedicineSelector: false,
  pendingAction: null,

  currentRound: 1,
  dragCaseId: null,
  events: [],
  quarantineSlots: MAX_QUARANTINE_SLOTS,
  isQuarantineDay: true,

  addEvent: (event) => {
    const newEvent: ContagionEvent = {
      ...event,
      id: `event_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      timestamp: Date.now(),
    }
    set({ events: [newEvent, ...get().events].slice(0, 30) })
  },

  clearEvents: () => set({ events: [] }),

  startDrag: (caseId: string) => set({ dragCaseId: caseId }),
  endDrag: () => set({ dragCaseId: null }),

  moveToIsolation: (caseId: string) => {
    const state = get()
    const isolatedCount = state.cases.filter(c => c.isIsolated).length
    if (isolatedCount >= state.quarantineSlots) return

    const targetCase = state.cases.find(c => c.id === caseId)
    if (!targetCase || targetCase.status === 'cured' || targetCase.status === 'accident') return

    const updatedCases = state.cases.map(c =>
      c.id === caseId ? { ...c, isIsolated: true, status: 'isolated' as const } : c
    )

    set({
      cases: updatedCases,
      activeCaseId: state.activeCaseId === caseId ? null : state.activeCaseId,
      dragCaseId: null,
    })

    get().addEvent({
      round: state.currentRound,
      type: 'isolate',
      caseId,
      petName: targetCase.petName,
      message: `${targetCase.petName} 已移入隔离舱`,
    })
  },

  removeFromIsolation: (caseId: string) => {
    const state = get()
    const updatedCases = state.cases.map(c =>
      c.id === caseId ? { ...c, isIsolated: false, status: 'waiting' as const } : c
    )
    set({ cases: updatedCases })
  },

  advanceRound: () => {
    const state = get()
    const newRound = state.currentRound + 1
    let reputationLoss = 0
    const eventsToAdd: Omit<ContagionEvent, 'id' | 'timestamp'>[] = []
    let updatedCases = [...state.cases]

    const activeInfectious = updatedCases.filter(c =>
      c.infectious && !c.isIsolated && c.status !== 'cured' && c.status !== 'accident'
    )

    const waitingCases = updatedCases.filter(c =>
      !c.isIsolated && c.status !== 'cured' && c.status !== 'accident'
    )

    for (const source of activeInfectious) {
      if (source.latencyRounds > 0) {
        updatedCases = updatedCases.map(c =>
          c.id === source.id ? { ...c, latencyRounds: c.latencyRounds - 1 } : c
        )
        continue
      }

      if (source.isHighRisk) {
        reputationLoss += 5
        eventsToAdd.push({
          round: newRound,
          type: 'reputation_loss',
          caseId: source.id,
          petName: source.petName,
          message: `高风险病例 ${source.petName} 未隔离！声誉 -5`,
        })
      }

      for (const target of waitingCases) {
        if (target.id === source.id) continue
        if (target.infectious) continue

        const roll = Math.random()
        if (roll < source.infectionChance) {
          const spreadSymptom = getRandomSpreadSymptom()
          const existingSymptoms = target.symptomIds
          const hasSymptom = existingSymptoms.includes(spreadSymptom)

          if (!hasSymptom) {
            updatedCases = updatedCases.map(c => {
              if (c.id === target.id) {
                const newSymptoms = [...c.symptomIds, spreadSymptom]
                const newHighRisk = c.urgency === 'high' || (c.urgency === 'medium' && newSymptoms.length > 2)
                eventsToAdd.push({
                  round: newRound,
                  type: 'new_symptom',
                  caseId: target.id,
                  petName: target.petName,
                  message: `${source.petName} 传染了 ${target.petName}！新增症状`,
                })
                return {
                  ...c,
                  symptomIds: newSymptoms,
                  infectious: true,
                  infectionChance: Math.min(0.7, source.infectionChance * 0.8),
                  latencyRounds: 1,
                  isHighRisk: newHighRisk,
                }
              }
              return c
            })
          }
        }
      }
    }

    if (Math.random() < 0.4) {
      const newCase = generatePetCase()
      updatedCases.push(newCase)
      eventsToAdd.push({
        round: newRound,
        type: 'spread',
        caseId: newCase.id,
        petName: newCase.petName,
        message: `新病例 ${newCase.petName} 到达诊所！`,
      })
    }

    const newPlayer = {
      ...state.player,
      reputation: Math.max(0, Math.min(100, state.player.reputation - reputationLoss)),
    }

    set({
      cases: updatedCases,
      currentRound: newRound,
      player: newPlayer,
    })

    for (const evt of eventsToAdd) {
      get().addEvent(evt)
    }
  },

  selectCase: (id: string) => {
    const state = get()
    if (state.gamePhase === 'accident' || state.gamePhase === 'result') return
    const targetCase = state.cases.find(c => c.id === id)
    if (!targetCase || targetCase.isIsolated) return
    set({
      activeCaseId: id,
      gamePhase: 'diagnosing',
      showMedicineSelector: false,
      selectedMedicineId: null,
      pendingAction: null,
    })
  },

  examine: () => {
    const state = get()
    const activeCase = state.cases.find(c => c.id === state.activeCaseId)
    if (!activeCase) return

    const scanner = state.equipment.find(e => e.requiredAction === 'examine')
    if (scanner?.status !== 'normal') return
    if (state.actionCooldowns.examine > Date.now()) return

    const updatedCases = state.cases.map(c =>
      c.id === activeCase.id ? { ...c, examined: true } : c
    )

    set({
      cases: updatedCases,
      actionCooldowns: { ...state.actionCooldowns, examine: Date.now() + 3000 },
    })
  },

  medicate: () => {
    set({ showMedicineSelector: true, pendingAction: 'medicate' })
  },

  inject: () => {
    set({ showMedicineSelector: true, pendingAction: 'inject' })
  },

  feed: () => {
    set({ showMedicineSelector: true, pendingAction: 'feed' })
  },

  isolate: () => {
    const state = get()
    const activeCase = state.cases.find(c => c.id === state.activeCaseId)
    if (!activeCase) return
    get().moveToIsolation(activeCase.id)
    set({ gamePhase: 'idle', activeCaseId: null })
  },

  selectMedicine: (id: string) => {
    const state = get()
    const action = state.pendingAction
    if (!action) return

    const medicine = getMedicine(id)
    if (medicine && state.player.coins < medicine.cost) {
      const activeCase = state.cases.find(c => c.id === state.activeCaseId)
      if (!activeCase) return

      const disease = getDisease(activeCase.diseaseId)
      const itemType = action === 'feed' ? '食物' : '药品'
      const result: DiagnosisResult = {
        success: false,
        diseaseName: disease?.name || '',
        actionTaken: action,
        correctAction: disease?.correctAction || 'medicate',
        medicineUsed: id,
        correctMedicine: disease?.medicineId || null,
        coinsEarned: 0,
        medicineCost: medicine.cost,
        accidentType: null,
        damagedEquipment: null,
        message: `星币不足！${medicine.name} 需要 ${medicine.cost} ⬡，你只有 ${state.player.coins} ⬡`,
        errorType: 'funds',
      }

      set({
        gamePhase: 'result',
        diagnosisResult: result,
        showMedicineSelector: false,
        selectedMedicineId: null,
        pendingAction: null,
      })
      return
    }

    get().performTreatment(action, id)
  },

  cancelMedicineSelect: () => {
    set({ showMedicineSelector: false, selectedMedicineId: null, pendingAction: null })
  },

  performTreatment: (action: ActionType, medicineId?: string | null) => {
    const state = get()
    const activeCase = state.cases.find(c => c.id === state.activeCaseId)
    if (!activeCase) return

    const disease = getDisease(activeCase.diseaseId)
    if (!disease) return

    const requiredEquip = state.equipment.find(e => e.requiredAction === action)
    if (requiredEquip?.status !== 'normal') return

    const actionCorrect = action === disease.correctAction
    const needsMedicine = disease.medicineId !== null
    const medicine = medicineId ? getMedicine(medicineId) : null
    const medicineCorrect = !needsMedicine || (medicineId !== undefined && medicineId === disease.medicineId)
    const medicineCost = medicine?.cost || 0

    let errorType: 'action' | 'medicine' | null = null
    if (!actionCorrect) errorType = 'action'
    else if (actionCorrect && !medicineCorrect) errorType = 'medicine'

    const isCorrect = actionCorrect && medicineCorrect

    if (isCorrect) {
      const coinsEarned = getCoinsForUrgency(activeCase.urgency)
      const expGain = activeCase.urgency === 'high' ? 30 : activeCase.urgency === 'medium' ? 20 : 10
      const reputationGain = activeCase.isHighRisk ? 10 : activeCase.infectious ? 5 : 2
      const netCoins = coinsEarned - medicineCost
      const newExp = state.player.exp + expGain
      const levelUp = newExp >= expPerLevel
      const newLevel = levelUp ? state.player.level + 1 : state.player.level
      const newExpAfterLevel = levelUp ? newExp - expPerLevel : newExp

      const updatedCases = state.cases.map(c =>
        c.id === activeCase.id ? { ...c, status: 'cured' as const, isIsolated: false } : c
      )

      const itemType = action === 'feed' ? '食物' : action === 'inject' ? '注射剂' : '药品'
      let message = `诊断正确！${activeCase.petName} 的「${disease.name}」已治愈！`
      if (medicineCost > 0) {
        message += `（扣除${itemType}费 ${medicineCost} ⬡）`
      }

      const result: DiagnosisResult = {
        success: true,
        diseaseName: disease.name,
        actionTaken: action,
        correctAction: disease.correctAction,
        medicineUsed: medicineId || null,
        correctMedicine: disease.medicineId,
        coinsEarned: netCoins,
        medicineCost,
        accidentType: null,
        damagedEquipment: null,
        message,
        errorType: null,
      }

      set({
        cases: updatedCases,
        player: {
          ...state.player,
          coins: state.player.coins + netCoins,
          level: newLevel,
          exp: newExpAfterLevel,
          cured: state.player.cured + 1,
          totalIncome: state.player.totalIncome + coinsEarned,
          reputation: Math.min(100, state.player.reputation + reputationGain),
        },
        gamePhase: 'result',
        diagnosisResult: result,
        showMedicineSelector: false,
        selectedMedicineId: null,
        pendingAction: null,
      })

      get().addEvent({
        round: state.currentRound,
        type: 'cured',
        caseId: activeCase.id,
        petName: activeCase.petName,
        message: `${activeCase.petName} 治愈成功！声誉 +${reputationGain}`,
      })
    } else {
      const penalty = getPenaltyForAccident(activeCase.urgency)
      const totalDeduction = penalty + medicineCost
      const damagedEquipId = disease.accidentType === 'bite'
        ? requiredEquip?.id || null
        : null

      const updatedCases = state.cases.map(c =>
        c.id === activeCase.id ? { ...c, status: 'accident' as const } : c
      )

      const updatedEquipment = damagedEquipId
        ? state.equipment.map(e =>
            e.id === damagedEquipId ? { ...e, status: 'damaged' as const } : e
          )
        : state.equipment

      let message = ''
      const itemType = action === 'feed' ? '食物' : action === 'inject' ? '注射剂' : '药品'
      if (errorType === 'action') {
        message = `误诊！${activeCase.petName} 患的是「${disease.name}」，应该${getActionLabel(disease.correctAction)}而不是${getActionLabel(action)}！`
        if (medicineCost > 0) {
          message += `（扣除${itemType}费 ${medicineCost} ⬡）`
        }
      } else if (errorType === 'medicine') {
        const correctMed = disease.medicineId ? getMedicine(disease.medicineId) : null
        const usedMed = medicineId ? getMedicine(medicineId) : null
        message = `用错${itemType}了！${activeCase.petName} 患的是「${disease.name}」，应该用「${correctMed?.name || '正确物品'}」而不是「${usedMed?.name || '未知物品'}」！（扣除${itemType}费 ${medicineCost} ⬡）`
      }

      const result: DiagnosisResult = {
        success: false,
        diseaseName: disease.name,
        actionTaken: action,
        correctAction: disease.correctAction,
        medicineUsed: medicineId || null,
        correctMedicine: disease.medicineId,
        coinsEarned: -totalDeduction,
        medicineCost,
        accidentType: disease.accidentType,
        damagedEquipment: damagedEquipId,
        message,
        errorType,
      }

      set({
        cases: updatedCases,
        equipment: updatedEquipment,
        player: {
          ...state.player,
          coins: Math.max(0, state.player.coins - totalDeduction),
          misdiagnosed: state.player.misdiagnosed + 1,
          reputation: Math.max(0, state.player.reputation - 3),
        },
        gamePhase: 'accident',
        accidentType: disease.accidentType,
        diagnosisResult: result,
        showMedicineSelector: false,
        selectedMedicineId: null,
        pendingAction: null,
      })
    }
  },

  repairEquipment: (id: string) => {
    const state = get()
    const equip = state.equipment.find(e => e.id === id)
    if (!equip || equip.status === 'normal') return
    if (state.player.coins < equip.repairCost) return

    set({
      equipment: state.equipment.map(e =>
        e.id === id ? { ...e, status: 'normal' as const } : e
      ),
      player: {
        ...state.player,
        coins: state.player.coins - equip.repairCost,
      },
    })
  },

  dismissResult: () => {
    const state = get()
    const remainingCases = state.cases.filter(c => c.status !== 'cured' && c.status !== 'accident')
    while (remainingCases.length < 4) {
      remainingCases.push(generatePetCase())
    }

    set({
      activeCaseId: null,
      gamePhase: 'idle',
      diagnosisResult: null,
      cases: remainingCases,
    })
  },

  dismissAccident: () => {
    const state = get()
    const remainingCases = state.cases.filter(c => c.status !== 'cured' && c.status !== 'accident')
    while (remainingCases.length < 4) {
      remainingCases.push(generatePetCase())
    }

    set({
      activeCaseId: null,
      gamePhase: 'idle',
      accidentType: null,
      diagnosisResult: null,
      cases: remainingCases,
    })
  },

  generateNewCase: () => {
    const state = get()
    const newCase = generatePetCase()
    set({ cases: [...state.cases, newCase] })
    get().addEvent({
      round: state.currentRound,
      type: 'spread',
      caseId: newCase.id,
      petName: newCase.petName,
      message: `新病例 ${newCase.petName} 到达诊所！`,
    })
  },

  loadTestCases: () => {
    set({
      cases: generateTestCases(),
      activeCaseId: null,
      gamePhase: 'idle',
      accidentType: null,
      diagnosisResult: null,
      showMedicineSelector: false,
      selectedMedicineId: null,
      pendingAction: null,
      currentRound: 1,
      events: [],
      player: { ...initialPlayer },
    })
  },

  resetGame: () => {
    set({
      cases: generateInitialCases(5),
      activeCaseId: null,
      player: { ...initialPlayer },
      equipment: initialEquipment.map(e => ({ ...e })),
      gamePhase: 'idle',
      accidentType: null,
      diagnosisResult: null,
      actionCooldowns: {
        examine: 0,
        medicate: 0,
        inject: 0,
        feed: 0,
        isolate: 0,
      },
      showMedicineSelector: false,
      selectedMedicineId: null,
      pendingAction: null,
      currentRound: 1,
      dragCaseId: null,
      events: [],
    })
  },
}))
