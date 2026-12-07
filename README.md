# Registro de Ocorrências

Aplicação web responsiva (mobile-first) para registro de ocorrências de colaboradores, com autenticação individual, banco de dados local SQLite e geração de documento PDF para impressão e assinatura física.

## Funcionalidades

- **Cadastro e Login de Colaboradores**
  - Usuário definido pelo colaborador e senha forte (mínimo 8 caracteres, com letra maiúscula, letra minúscula, número e caractere especial).
  - Dados cadastrais: nome completo, CPF (com validação), número de matrícula (exatamente 6 dígitos numéricos), unidade em que atua, função/cargo e e-mail.
  - Edição de perfil com reaproveitamento automático no relatório PDF.
- **Registro de Ocorrências**
  - Data da ocorrência restrita ao período de 7 dias anteriores ou posteriores à data atual.
  - Tipos: **Atraso**, **Ausência**, **Curso externo** e **Outros** (com detalhamento obrigatório).
  - Descrição e data/hora de registro preenchida automaticamente.
  - Filtros por tipo e busca textual, além de edição e exclusão.
  - Layout adaptado para celular (cards) e desktop (tabela).
- **Documento PDF para Impressão**
  - Reaproveita automaticamente nome, unidade, função/cargo e matrícula (6 dígitos) do cadastro.
  - Lista todas as ocorrências em tabela formatada para A4.
  - Inclui duas linhas em branco na parte inferior para assinatura física do colaborador e do gestor.
  - Botões para **Baixar PDF** e **Imprimir**.

## Como executar

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend (Express + SQLite): `http://localhost:3001`

Para gerar a versão de produção e servir tudo em uma única porta:

```bash
npm run build
npm start
```

O banco de dados SQLite é criado automaticamente em `data/ocorrencias.db`.
