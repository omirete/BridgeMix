import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react'

export type DeckId = 'A' | 'B'

export interface SessionTrack {
  trackId: string
  deckId: DeckId
  fileName: string
  bpm: number | null
  duration: number
  loadedAt: number
}

interface AppContextValue {
  crossfader: number
  masterVolume: number
  guideOpen: boolean
  loadedTracks: SessionTrack[]
  transitionSteps: string[]
  setCrossfader: (value: number) => void
  setMasterVolume: (value: number) => void
  setGuideOpen: (value: boolean) => void
  toggleGuide: () => void
  registerTrack: (track: SessionTrack) => void
  setTransitionSteps: (steps: string[]) => void
}

const AppContext = createContext<AppContextValue | undefined>(undefined)

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max)

export function AppProvider({ children }: PropsWithChildren): JSX.Element {
  const [crossfader, setCrossfaderState] = useState<number>(0)
  const [masterVolume, setMasterVolumeState] = useState<number>(0.85)
  const [guideOpen, setGuideOpen] = useState<boolean>(false)
  const [loadedTracks, setLoadedTracks] = useState<SessionTrack[]>([])
  const [transitionSteps, setTransitionSteps] = useState<string[]>([])

  const setCrossfader = useCallback((value: number): void => {
    setCrossfaderState(clamp(value, -1, 1))
  }, [])

  const setMasterVolume = useCallback((value: number): void => {
    setMasterVolumeState(clamp(value, 0, 1))
  }, [])

  const toggleGuide = useCallback((): void => {
    setGuideOpen((currentValue: boolean) => !currentValue)
  }, [])

  const registerTrack = useCallback((track: SessionTrack): void => {
    setLoadedTracks((currentTracks: SessionTrack[]) => {
      const remainingTracks = currentTracks.filter(
        (currentTrack: SessionTrack) => currentTrack.trackId !== track.trackId,
      )
      return [...remainingTracks, track].sort(
        (firstTrack: SessionTrack, secondTrack: SessionTrack) =>
          firstTrack.loadedAt - secondTrack.loadedAt,
      )
    })
  }, [])

  const value = useMemo<AppContextValue>(
    () => ({
      crossfader,
      masterVolume,
      guideOpen,
      loadedTracks,
      transitionSteps,
      setCrossfader,
      setMasterVolume,
      setGuideOpen,
      toggleGuide,
      registerTrack,
      setTransitionSteps,
    }),
    [
      crossfader,
      masterVolume,
      guideOpen,
      loadedTracks,
      transitionSteps,
      setCrossfader,
      setMasterVolume,
      setGuideOpen,
      setTransitionSteps,
      toggleGuide,
      registerTrack,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useAppContext(): AppContextValue {
  const contextValue = useContext(AppContext)

  if (contextValue === undefined) {
    throw new Error('useAppContext must be used within an AppProvider')
  }

  return contextValue
}
