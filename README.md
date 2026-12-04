# App Fit One

Aplicativo mobile da academia **Fit One Manaus**. O personal prescreve o treino, o aluno treina pelo celular (inclusive sem internet), acompanha a evolução e participa da comunidade da academia. O dono acompanha check-ins, equipe e quem parou de treinar.

Projeto real, em teste com a academia. Desenvolvido por **Carlos Victor** ([@cvictor7](https://github.com/cvictor7)). Marca Fit One usada com autorização da academia.

**Stack:** React Native + Expo (SDK 58) · TypeScript · Expo Router · Supabase (Postgres, Auth, Storage, RLS) · Skia

---

## O que o app faz

**Aluno**
- Plano de treino prescrito pelo personal, com vídeo/foto de cada exercício, séries, carga e descanso
- Modo treino: cronômetro de descanso com voz, registro de carga e repetições, anotações por exercício e recordes pessoais
- Várias modalidades: musculação, corrida e caminhada com GPS (mapa do percurso), timers (EMOM, AMRAP, Tabata) e treino Hybrid por estações
- **Funciona offline:** o plano fica salvo no celular, e treinos feitos sem sinal entram numa fila que sobe sozinha quando a internet volta
- Evolução: histórico, gráficos de carga e conquistas
- Compartilhar o treino em formato de story (imagem montada com Skia em alta resolução)
- Check-in na academia por QR Code

**Personal**
- Lista de alunos, montagem de planos e modelos, biblioteca de exercícios com mídia
- Notas por aluno e conversa direta com o aluno

**Comunidade**
- Feed com publicações, curtidas, comentários e menções
- Desafios com ranking e clubes com chat em grupo
- Notificações

**Dono / admin**
- Avisos para a academia, gestão da equipe e dos check-ins
- "Quem sumiu": alunos sem treino nem check-in há 14 dias ou mais, com o personal responsável
- Redefinir senha do aluno na recepção

---

## Arquitetura

```
src/
  app/          telas (Expo Router: cada arquivo é uma rota)
    (tabs)/     Hoje, Treinar, Evolução, Comunidade, Perfil
    personal/   área do personal
    sessao/     modo treino, conclusão e compartilhamento
  components/   componentes de interface reutilizáveis
  lib/          regras e acesso a dados (Supabase, fila offline, GPS, timer, voz)
supabase/
  migrations/   27 migrações SQL versionadas (tabelas, funções e políticas RLS)
  demo/         dados de demonstração
```

- **Banco:** PostgreSQL no Supabase, com cerca de 30 tabelas (academias, perfis, planos, sessões, séries, recordes, publicações, desafios, clubes, mensagens, check-ins...).
- **Segurança:** Row Level Security em todas as tabelas, com mais de 70 políticas. O aluno só vê os próprios dados, o personal só vê os seus alunos, e cada academia é isolada das outras.
- **Offline:** cache do plano no AsyncStorage e fila de envio (`src/lib/fila-envio.ts`) que tenta de novo ao abrir o app, ao voltar para ele e a cada minuto.
- **LGPD:** registro de consentimento, política de privacidade e exclusão de conta pelo próprio app (`docs/`).

---

## Rodar localmente

Pré-requisitos: Node 20+ e o app **Expo Go** no celular.

```bash
npm install
npx expo start
```

Leia o QR Code com o Expo Go (Android) ou com a câmera (iPhone).

Para usar o seu próprio Supabase, crie um projeto, rode os arquivos de `supabase/migrations/` em ordem no SQL Editor e troque a URL e a chave pública em `src/lib/supabase.ts`. A chave usada ali é a publicável: quem protege os dados são as políticas RLS do banco.

---

## Status

- Funcionando e em teste de campo com alunos e personal da academia
- Próximos passos: grade de aulas com reserva de vaga, relatório para o dono, painel web (Next.js) para personal e admin, publicação nas lojas
