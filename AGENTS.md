# Regras do Projeto — Registro de Ocorrências

## Commits e Push Automáticos no GitHub

- Ao concluir qualquer tarefa que modifique arquivos do projeto (após verificar que o build/testes passam):
  1. Verifique `git status` para garantir que nenhum arquivo sensível (`.env`, credenciais, banco de dados `data/*.db`) será incluído.
  2. Faça `git add` das alterações relevantes e crie um commit com mensagem clara em português no padrão Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).
  3. Se o remote `origin` estiver configurado, execute `git push` automaticamente para a branch atual (`main`).
  4. Informe o hash curto do commit e o status do push na resposta final ao usuário.
