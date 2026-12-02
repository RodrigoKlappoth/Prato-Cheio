import { banco, encerrar } from '../src/db.js';
import { cadastrarPeloSite, cadastrarOng, cadastrarCoordenacao, avaliarOng, editarConta } from '../src/usuarios.js';
import { criarDoacao, aceitar, confirmarRetirada } from '../src/doacoes.js';
import { hojeNaRede } from '../src/regras.js';

// Deixa o banco num estado bom para demonstrar o sistema: apaga tudo e recria
// contas e doações previsíveis, com a senha 12345678 em todas.
//
// Tudo aqui passa pelas regras de src/usuarios.js e src/doacoes.js, e não por
// INSERT direto. Então o seed não consegue criar um estado que o sistema não
// produziria — e, de quebra, é um teste de fumaça contra o banco de verdade.

const SENHA = '12345678';
const ESTADO = 'SC';
const JOINVILLE = 'Joinville';
const BLUMENAU = 'Blumenau';

function dia(deslocamento) {
  const meioDia = new Date(`${hojeNaRede()}T12:00:00Z`);
  meioDia.setUTCDate(meioDia.getUTCDate() + deslocamento);
  return meioDia.toISOString().slice(0, 10);
}

async function apagarTudo() {
  const antes = {
    sessoes: await banco().sessao.count(),
    doacoes: await banco().doacao.count(),
    contas: await banco().usuario.count()
  };
  await banco().sessao.deleteMany();
  // Os contadores de tentativa de login (ADR 0015) não estão ligados a conta
  // nenhuma, e por isso não caem junto com elas.
  await banco().limiteDeTentativas.deleteMany();
  await banco().doacao.deleteMany();
  await banco().usuario.deleteMany();
  console.log(`Apagados: ${antes.contas} contas, ${antes.doacoes} doações, ${antes.sessoes} sessões.`);
}

async function semear() {
  const marta = await cadastrarCoordenacao({
    nome: 'Marta Coordenação',
    email: 'marta@pratocheio.org',
    senha: SENHA,
    estado: ESTADO,
    cidade: JOINVILLE
  });

  const { usuario: paulo } = await cadastrarPeloSite({
    nome: 'Padaria do Seu Paulo',
    email: 'paulo@padaria.com',
    senha: SENHA,
    estado: ESTADO,
    cidade: JOINVILLE
  });

  const { usuario: mercado } = await cadastrarPeloSite({
    nome: 'Mercado Central de Blumenau',
    email: 'mercado@blumenau.com',
    senha: SENHA,
    estado: ESTADO,
    cidade: BLUMENAU
  });

  // ONG criada pela coordenação no terminal: nasce aprovada (ADR 0003).
  const bancoDeAlimentos = await cadastrarOng({
    nome: 'Banco de Alimentos',
    email: 'contato@bancodealimentos.org',
    senha: SENHA,
    estado: ESTADO,
    cidade: JOINVILLE
  });

  // ONG que se cadastrou na tela: nasce pendente, esperando aprovação (ADR 0006).
  const { usuario: cozinha } = await cadastrarPeloSite({
    nome: 'Cozinha da Vila',
    email: 'contato@cozinhadavila.org',
    senha: SENHA,
    estado: ESTADO,
    cidade: JOINVILLE,
    papel: 'ong'
  });

  // Pendente em outra cidade: serve para mostrar que a coordenação aprova
  // qualquer cidade da rede, e não só a dela (ADR 0010).
  const { usuario: casaDeApoio } = await cadastrarPeloSite({
    nome: 'Casa de Apoio de Blumenau',
    email: 'contato@casadeapoio.org',
    senha: SENHA,
    estado: ESTADO,
    cidade: BLUMENAU,
    papel: 'ong'
  });

  // ONG aprovada em Joinville que depois corrigiu a conta para Blumenau: é o
  // alerta da RN-08 na tela da coordenação (ADR 0012). Passa pelo caminho de
  // verdade — cadastro, aprovação e correção da conta —, e não por INSERT.
  const { usuario: mesaSolidaria } = await cadastrarPeloSite({
    nome: 'Mesa Solidária',
    email: 'contato@mesasolidaria.org',
    senha: SENHA,
    estado: ESTADO,
    cidade: JOINVILLE,
    papel: 'ong'
  });
  const mesaAprovada = await avaliarOng(marta, mesaSolidaria.id, 'aprovada');
  const mesaEmBlumenau = await editarConta(mesaAprovada, { estado: ESTADO, cidade: BLUMENAU });

  // ONG aprovada que foi a Itajaí e voltou a Joinville: está onde foi
  // aprovada, e por isso aparece em "Foram e voltaram", e não em "Mudaram de
  // cidade" (ADR 0018).
  const { usuario: sopao } = await cadastrarPeloSite({
    nome: 'Sopão do Bairro',
    email: 'contato@sopaodobairro.org',
    senha: SENHA,
    estado: ESTADO,
    cidade: JOINVILLE,
    papel: 'ong'
  });
  const sopaoAprovado = await avaliarOng(marta, sopao.id, 'aprovada');
  const sopaoEmItajai = await editarConta(sopaoAprovado, { estado: ESTADO, cidade: 'Itajaí' });
  const sopaoDeVolta = await editarConta(sopaoEmItajai, { estado: ESTADO, cidade: JOINVILLE });

  const esperando = await criarDoacao(paulo, {
    tipo: 'Pães do dia',
    quantidade: '30 unidades',
    validade: dia(1)
  });

  const venceHoje = await criarDoacao(paulo, {
    tipo: 'Sopa de legumes',
    quantidade: '10 porções',
    validade: dia(0)
  });

  const emBlumenau = await criarDoacao(mercado, {
    tipo: 'Frutas',
    quantidade: '2 caixas',
    validade: dia(2)
  });

  const aceitaAgora = await criarDoacao(paulo, {
    tipo: 'Arroz cozido',
    quantidade: '8 porções',
    validade: dia(2)
  });
  await aceitar(bancoDeAlimentos, aceitaAgora.id);

  const jaRetirada = await criarDoacao(paulo, {
    tipo: 'Salada de frutas',
    quantidade: '5 porções',
    validade: dia(3)
  });
  await aceitar(bancoDeAlimentos, jaRetirada.id);
  await confirmarRetirada(bancoDeAlimentos, jaRetirada.id);

  // Publicada anteontem com prazo para ontem: hoje está vencida. Continua no
  // banco e não aparece na lista — é a RN-03 para mostrar na demonstração.
  const vencida = await criarDoacao(
    paulo,
    { tipo: 'Risoto', quantidade: '6 porções', validade: dia(-1) },
    new Date(`${dia(-2)}T12:00:00Z`)
  );

  return { marta, paulo, mercado, bancoDeAlimentos, cozinha, casaDeApoio, mesaEmBlumenau, sopaoDeVolta, esperando, venceHoje, emBlumenau, aceitaAgora, jaRetirada, vencida };
}

if (!process.argv.includes('--confirmar')) {
  console.error('Este comando APAGA todas as contas e doações do banco que está no .env.');
  console.error('Se é isso que você quer: npm run semear -- --confirmar');
  process.exitCode = 1;
} else {
  try {
    await apagarTudo();
    const semeado = await semear();

    console.log(`\nSenha de todas as contas: ${SENHA}\n`);
    console.log('  coordenação (admin)  marta@pratocheio.org            Joinville/SC');
    console.log('  doador               paulo@padaria.com               Joinville/SC');
    console.log('  doador               mercado@blumenau.com            Blumenau/SC');
    console.log('  ONG aprovada         contato@bancodealimentos.org    Joinville/SC');
    console.log('  ONG pendente         contato@cozinhadavila.org       Joinville/SC');
    console.log('  ONG pendente         contato@casadeapoio.org         Blumenau/SC');
    console.log('  ONG aprovada         contato@mesasolidaria.org       mudou de Joinville para Blumenau');
    console.log('  ONG aprovada         contato@sopaodobairro.org       foi a Itajaí e voltou para Joinville');
    console.log('\nDoações em Joinville:');
    console.log(`  nº ${semeado.esperando.id} esperando uma ONG, retirar até ${semeado.esperando.validade}`);
    console.log(`  nº ${semeado.venceHoje.id} esperando uma ONG, vence HOJE (${semeado.venceHoje.validade})`);
    console.log(`  nº ${semeado.aceitaAgora.id} aceita pelo Banco de Alimentos, esperando a retirada`);
    console.log(`  nº ${semeado.jaRetirada.id} retirada confirmada`);
    console.log(`  nº ${semeado.vencida.id} vencida: está no banco e NÃO aparece na lista (RN-03)`);
    console.log('\nNa tela da coordenação, em "Mudaram de cidade":');
    console.log(`  nº ${semeado.mesaEmBlumenau.id} Mesa Solidária, aprovada em Joinville e hoje em Blumenau`);
    console.log('\nNa tela da coordenação, em "Foram e voltaram":');
    console.log(`  nº ${semeado.sopaoDeVolta.id} Sopão do Bairro, foi a Itajaí e voltou para Joinville`);
    console.log('\nAvisos: o Banco de Alimentos tem um aviso por doação publicada em Joinville, e a Marta');
    console.log('tem os avisos das mudanças de cidade (botão Avisos, no topo).');
    console.log('\nDoação em Blumenau:');
    console.log(`  nº ${semeado.emBlumenau.id} só aparece para ONG de Blumenau (RN-06)`);
  } catch (erro) {
    console.error(`Não deu para semear: ${erro.message}`);
    process.exitCode = 1;
  } finally {
    await encerrar();
  }
}
