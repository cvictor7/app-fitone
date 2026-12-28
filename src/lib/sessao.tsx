import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

// Guarda quem está logado e em que ponto do cadastro a pessoa está.
// O layout raiz usa isso para decidir qual tela mostrar.

export type Perfil = { id: string; nome: string };
export type Papel = 'aluno' | 'personal' | 'admin';

type EstadoSessao = {
  carregando: boolean;
  sessao: Session | null;
  perfil: Perfil | null;
  aceitouTermos: boolean;
  gymId: string | null;
  papel: Papel | null;
  recarregar: () => Promise<void>;
  sair: () => Promise<void>;
};

const Contexto = createContext<EstadoSessao | null>(null);

// Cópia de quem é a pessoa (perfil, academia, papel) guardada no aparelho: o app abre na hora
// com ela e confere no banco por trás, em vez de esperar 3 consultas com a tela preta.
type Guardado = { perfil: Perfil | null; aceitouTermos: boolean; gymId: string | null; papel: Papel | null };
const chaveGuardado = (uid: string) => `fitone:sessao:${uid}`;

async function lerGuardado(uid: string): Promise<Guardado | null> {
  try {
    const txt = await AsyncStorage.getItem(chaveGuardado(uid));
    return txt ? (JSON.parse(txt) as Guardado) : null;
  } catch {
    return null;
  }
}

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [carregando, setCarregando] = useState(true);
  const [sessao, setSessao] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [aceitouTermos, setAceitouTermos] = useState(false);
  const [gymId, setGymId] = useState<string | null>(null);
  const [papel, setPapel] = useState<Papel | null>(null);

  const aplicar = useCallback((g: Guardado) => {
    setPerfil(g.perfil);
    setAceitouTermos(g.aceitouTermos);
    setGymId(g.gymId);
    setPapel(g.papel);
  }, []);

  const carregarDados = useCallback(async (s: Session | null) => {
    if (!s) {
      setPerfil(null);
      setAceitouTermos(false);
      setGymId(null);
      setPapel(null);
      return;
    }
    const [p, c, m] = await Promise.all([
      supabase.from('profiles').select('id, nome').eq('id', s.user.id).maybeSingle(),
      supabase
        .from('consentimentos')
        .select('tipo')
        .eq('user_id', s.user.id)
        .in('tipo', ['termos', 'privacidade'])
        .is('revogado_em', null),
      supabase.from('gym_members').select('gym_id, papel').eq('user_id', s.user.id).eq('ativo', true).limit(1),
    ]);
    // sem internet ou erro do banco: fica com o que já tinha (não manda a pessoa para o cadastro)
    if (p.error || c.error || m.error) return;
    const tipos = new Set((c.data ?? []).map((x) => x.tipo));
    const g: Guardado = {
      perfil: p.data ?? null,
      aceitouTermos: tipos.has('termos') && tipos.has('privacidade'),
      gymId: m.data?.[0]?.gym_id ?? null,
      papel: (m.data?.[0]?.papel as Papel) ?? null,
    };
    aplicar(g);
    AsyncStorage.setItem(chaveGuardado(s.user.id), JSON.stringify(g)).catch(() => {});
  }, [aplicar]);

  useEffect(() => {
    let ativo = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!ativo) return;
      setSessao(data.session);
      const guardado = data.session ? await lerGuardado(data.session.user.id) : null;
      if (!ativo) return;
      if (guardado) {
        // abre já com a cópia guardada e confere no banco sem segurar a tela
        aplicar(guardado);
        setCarregando(false);
        carregarDados(data.session).catch(() => {});
        return;
      }
      await carregarDados(data.session).catch(() => {});
      if (ativo) setCarregando(false);
    });
    const { data: escuta } = supabase.auth.onAuthStateChange((_evento, s) => {
      setSessao(s);
      // Fora do callback, para não travar o cliente do Supabase
      setTimeout(() => carregarDados(s), 0);
    });
    return () => {
      ativo = false;
      escuta.subscription.unsubscribe();
    };
  }, [carregarDados, aplicar]);

  const recarregar = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await carregarDados(data.session);
  }, [carregarDados]);

  const sair = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return (
    <Contexto.Provider value={{ carregando, sessao, perfil, aceitouTermos, gymId, papel, recarregar, sair }}>
      {children}
    </Contexto.Provider>
  );
}

export function useSessao() {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error('useSessao fora do ProvedorSessao');
  return ctx;
}
