"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { LayoutWrapper } from "@/components/layout-wrapper"

const api = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1") +
  ":" + (process.env.NEXT_PUBLIC_API_PORT || "8000") + "/v1"
type Entry = { id: string; name: string }
type Model = Entry & { owned_by: string; model_type: string }
const field = "block w-full mt-2 rounded-lg border bg-transparent p-2 dark:border-gray-600"
const button = "rounded-lg border px-4 py-2 disabled:opacity-50 dark:border-gray-600"
const settings = [
  ["temperature", "Temperature", 0.9, 0, 0.01],
  ["top_p", "Top P", 1, 0, 0.01],
  ["top_k", "Top K", 50, 0, 1],
  ["max_tokens", "Max tokens", 750, 1, 1],
  ["seed", "Seed", "", 0, 1],
] as const

async function request(path: string, init?: RequestInit) {
  const response = await fetch(api + path, { cache: "no-store", ...init })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(typeof error.detail === "string" ? error.detail : "Request failed. Check the API logs.")
  }
  return response
}

function inlineAudio(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function useAudio(source?: Blob) {
  const [url, setUrl] = useState("")
  useEffect(() => {
    const next = source ? URL.createObjectURL(source) : ""
    setUrl(next)
    return () => { if (next) URL.revokeObjectURL(next) }
  }, [source])
  return url
}

export default function LocalSpeech() {
  const [models, setModels] = useState<Model[]>([])
  const [model, setModel] = useState("")
  const [profiles, setProfiles] = useState<Entry[]>([])
  const [profile, setProfile] = useState("")
  const [audio, setAudio] = useState<File>()
  const [result, setResult] = useState<Blob>()
  const [transcript, setTranscript] = useState("")
  const [name, setName] = useState("")
  const [status, setStatus] = useState("")
  const [busy, setBusy] = useState(false)
  const sample = useAudio(audio)
  const output = useAudio(result)

  async function run(message: string, action: () => Promise<string>) {
    setBusy(true)
    setStatus(message)
    try { setStatus(await action()) }
    catch (error) { setStatus(error instanceof Error ? error.message : "Check the API on port 8000.") }
    finally { setBusy(false) }
  }

  function refresh() {
    return run("Scanning local models…", async () => {
      const list: Model[] = (await (await request("/models")).json()).data
      const local = list.filter(item => item.owned_by === "local")
      setModels(local)
      setModel(old => local.find(item => item.id === old)?.id || local[0]?.id || "")
      const voices: Entry[] = await (await request("/profiles")).json()
      setProfiles(voices)
      setProfile(old => voices.some(item => item.id === old) ? old : "")
      return local.length ? "" : "No TTS models found. Check OMLX_MODELS_DIR and refresh."
    })
  }

  useEffect(() => { void refresh() }, [])

  function save() {
    return run("Saving…", async () => {
      if (!audio || !transcript.trim() || !name.trim()) return "Add audio, transcript and a profile name."
      const data = new FormData()
      data.append("audio", audio)
      data.append("name", name.trim())
      data.append("transcript", transcript.trim())
      const voice = await (await request("/profiles", {method: "POST", body: data})).json()
      setProfiles([...profiles, voice])
      setProfile(voice.id)
      setAudio(undefined)
      setTranscript("")
      setName("")
      return "Voice saved locally."
    })
  }

  function remove() {
    if (!confirm("Delete this saved reference audio and transcript?")) return
    return run("Deleting…", async () => {
      await request("/profiles/" + profile, {method: "DELETE"})
      setProfiles(profiles.filter(item => item.id !== profile))
      setProfile("")
      return "Voice deleted."
    })
  }

  function generate(data: FormData) {
    return run("Generating speech…", async () => {
      const input = String(data.get("input")).trim()
      if (!input) return "Enter text to speak."
      const body: Record<string, unknown> = {model, input, response_format: "wav", instruct: data.get("instruct") || null}
      for (const [key] of settings) if (data.get(key)) body[key] = Number(data.get(key))
      if (profile) body.profile_id = profile
      else {
        if (!!audio !== !!transcript.trim()) return "Provide both audio and its transcript."
        if (audio) {
          body.ref_audio = await inlineAudio(audio)
          body.ref_text = transcript.trim()
        }
      }
      const response = await request("/audio/speech", {
        method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body),
      })
      setResult(await response.blob())
      return "Speech ready"
    })
  }

  return <LayoutWrapper activeTab="audio" activePage="text-to-speech">
    <main className="flex-1 overflow-auto p-6">
      <form className="mx-auto max-w-5xl space-y-6 text-sm" onSubmit={event => {
        event.preventDefault()
        void generate(new FormData(event.currentTarget))
      }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Local speech synthesis</h1>
          <Link className="underline" href="/text-to-speech/classic">Classic Studio</Link>
        </div>
        <fieldset disabled={busy} className="space-y-5">
          <div className="flex items-end gap-3">
            <label className="min-w-0 flex-1">Local model
              <select className={field} value={model} onChange={e => setModel(e.target.value)}>
                {models.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <button type="button" className={button} onClick={refresh}>Refresh</button>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="space-y-4 rounded-xl border p-5 dark:border-gray-700">
              <h2 className="text-lg font-semibold">Voice reference</h2>
              <p>Use a voice you have permission to clone. Saved samples and transcripts stay on this Mac.</p>
              <select aria-label="Voice profile" className={field} value={profile} onChange={e => { setProfile(e.target.value); setAudio(undefined); setTranscript(""); setName("") }}>
                <option value="">No profile · optional reference</option>
                {profiles.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              {profile ? <button className={button} type="button" onClick={remove}>Delete profile</button> :
                <div className="space-y-3" hidden={!!profile}>
                  <input aria-label="Reference audio" type="file" accept="audio/*" className="w-full" onChange={e => setAudio(e.target.files?.[0])}/>
                  {sample && <audio className="w-full" controls src={sample}/>}
                  <label className="block">Exact transcript<textarea className={field} rows={3} value={transcript} onChange={e => setTranscript(e.target.value)}/></label>
                  <input className={field} placeholder="Profile name" value={name} onChange={e => setName(e.target.value)}/>
                  <button className={button} type="button" onClick={save}>Save voice</button>
                </div>}
            </section>
            <section className="space-y-4 rounded-xl border p-5 dark:border-gray-700">
              <h2 className="text-lg font-semibold">Speech</h2>
              <p>Breeze reads English and Mandarin. Other models may differ in language and cloning support.</p>
              <label className="block">Text to speak<textarea className={field} required name="input" rows={7} placeholder="Welcome home. 歡迎回家。"/></label>
              <label className="block">Emotion or direction<input className={field} name="instruct" placeholder="Warm and joyful · 溫柔而開心"/></label>
            </section>
          </div>
          <details><summary className="cursor-pointer font-medium">Generation settings</summary>
            <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-5">
              {settings.map(([key, label, value, min, step]) => <label key={key}>{label}
                <input className={field} name={key} type="number" min={min} step={step} max={key === "top_p" ? 1 : key === "seed" ? 4294967295 : undefined} defaultValue={value} required={key !== "seed"} placeholder="Random"/>
              </label>)}
            </div>
          </details>
          <div className="flex items-center gap-4">
            <button disabled={!model} className="rounded-lg bg-blue-600 px-5 py-3 font-medium text-white disabled:opacity-50">Generate speech</button>
            <span role="status">{status}</span>
          </div>
        </fieldset>
        {output && <div className="flex items-center gap-5"><audio controls className="flex-1" src={output}/><a className="underline" download="speech.wav" href={output}>Download WAV</a></div>}
      </form>
    </main>
  </LayoutWrapper>
}
