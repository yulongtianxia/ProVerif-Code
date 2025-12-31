// 导入所需库
const { ethers } = require("ethers");
const { MerkleTree } = require("merkletreejs");
const keccak256 = require("keccak256");
const { performance } = require("perf_hooks");

// --- 1. 环境配置和模拟数据 ---

// A. 连接到 Ganache 节点
const provider = new ethers.JsonRpcProvider("http://127.0.0.1:7545");

// B. 配置多个参与方钱包 (请替换为您的 Ganache 私钥)
const adminWallet = new ethers.Wallet("0xecb46d64ba2f2b55ecea49c1b64dbbac7cd796354abe9a14147aa2575d8c4eda", provider); // 替换私钥
const institutionWallet1 = new ethers.Wallet("0x56a004e5cef20e45b4a709e1a706081f211b57e2439263aa65db1f9cad4ad951", provider); // 替换私钥
const institutionWallet2 = new ethers.Wallet("0xf46b0ee16ccd685c1d555f6b3167ad5fa0b9b6f11cb16a81d8d20f0c1204add0", provider); // 替换私钥
const institutionWallet3 = new ethers.Wallet("0x2c3c6e67c7c003103e9b83464e06f8d027fe150d6ef5acd38362a6f981f2c5ae", provider); // 替换私钥

const institutions = [institutionWallet1, institutionWallet2, institutionWallet3];

// C. 模拟6个机构的原始数据
const institutionData = {
    node1: "Data from Institution Alpha",
    node2: "Data from Institution Bravo",
    node3: "Data from Institution Charlie",
    node4: "Data from Institution Delta",
    node5: "Data from Institution Echo",
    node6: "Data from Institution Foxtrot"
};

// D. 智能合约的 ABI 和 Bytecode (来自 ConsortiumMerkleVerifier.sol 编译结果)
const abi = [
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "_requiredVotes",
				"type": "uint256"
			}
		],
		"stateMutability": "nonpayable",
		"type": "constructor"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "institution",
				"type": "address"
			}
		],
		"name": "InstitutionAdded",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "institution",
				"type": "address"
			}
		],
		"name": "InstitutionRemoved",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "uint256",
				"name": "proposalId",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "bytes32",
				"name": "newRoot",
				"type": "bytes32"
			}
		],
		"name": "ProposalExecuted",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "uint256",
				"name": "proposalId",
				"type": "uint256"
			},
			{
				"indexed": true,
				"internalType": "address",
				"name": "voter",
				"type": "address"
			}
		],
		"name": "ProposalVoted",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "uint256",
				"name": "proposalId",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "bytes32",
				"name": "newRoot",
				"type": "bytes32"
			},
			{
				"indexed": true,
				"internalType": "address",
				"name": "proposer",
				"type": "address"
			}
		],
		"name": "RootProposalCreated",
		"type": "event"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "institutionAddress",
				"type": "address"
			}
		],
		"name": "addInstitution",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "admin",
		"outputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "currentMerkleRoot",
		"outputs": [
			{
				"internalType": "bytes32",
				"name": "",
				"type": "bytes32"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "institutionCount",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			}
		],
		"name": "institutions",
		"outputs": [
			{
				"internalType": "bool",
				"name": "",
				"type": "bool"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "proposalCounter",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "proposals",
		"outputs": [
			{
				"internalType": "bytes32",
				"name": "newRoot",
				"type": "bytes32"
			},
			{
				"internalType": "uint256",
				"name": "voteCount",
				"type": "uint256"
			},
			{
				"internalType": "bool",
				"name": "executed",
				"type": "bool"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "bytes32",
				"name": "newRoot",
				"type": "bytes32"
			}
		],
		"name": "proposeNewRoot",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "proposalId",
				"type": "uint256"
			}
		],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "institutionAddress",
				"type": "address"
			}
		],
		"name": "removeInstitution",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "requiredVotes",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "_newRequiredVotes",
				"type": "uint256"
			}
		],
		"name": "setRequiredVotes",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "bytes32[]",
				"name": "proof",
				"type": "bytes32[]"
			},
			{
				"internalType": "bytes32",
				"name": "leaf",
				"type": "bytes32"
			}
		],
		"name": "verifyProof",
		"outputs": [
			{
				"internalType": "bool",
				"name": "",
				"type": "bool"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "proposalId",
				"type": "uint256"
			}
		],
		"name": "voteForProposal",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	}
];
const bytecode = "0x" + "60806040523480156200001157600080fd5b50604051620017193803806200171983398181016040528101906200003791906200010c565b33600160006101000a81548173ffffffffffffffffffffffffffffffffffffffff021916908373ffffffffffffffffffffffffffffffffffffffff16021790555060008111620000be576040517f08c379a0000000000000000000000000000000000000000000000000000000008152600401620000b590620001c5565b60405180910390fd5b8060048190555050620001e7565b600080fd5b6000819050919050565b620000e681620000d1565b8114620000f257600080fd5b50565b6000815190506200010681620000db565b92915050565b600060208284031215620001255762000124620000cc565b5b60006200013584828501620000f5565b91505092915050565b600082825260208201905092915050565b7f526571756972656420766f746573206d7573742062652067726561746572207460008201527f68616e2030000000000000000000000000000000000000000000000000000000602082015250565b6000620001ad6025836200013e565b9150620001ba826200014f565b604082019050919050565b60006020820190508181036000830152620001e0816200019e565b9050919050565b61152280620001f76000396000f3fe608060405234801561001057600080fd5b50600436106100cf5760003560e01c8063af5b22911161008c578063bd31a4d811610066578063bd31a4d814610226578063c4d9dcaf14610244578063e8fc3ef814610260578063f851a4401461027e576100cf565b8063af5b2291146101aa578063b2d9767f146101c6578063b80ac7df146101f6576100cf565b806301150b93146100d4578063013cf08b14610104578063045c6ce0146101365780630c0512e9146101525780638747d5ed146101705780639ea971901461018c575b600080fd5b6100ee60048036038101906100e99190610d6e565b61029c565b6040516100fb9190610db4565b60405180910390f35b61011e60048036038101906101199190610dfb565b610420565b60405161012d93929190610e52565b60405180910390f35b610150600480360381019061014b9190610dfb565b610457565b005b61015a6106f7565b6040516101679190610db4565b60405180910390f35b61018a60048036038101906101859190610ee7565b6106fd565b005b6101946108cf565b6040516101a19190610f14565b60405180910390f35b6101c460048036038101906101bf9190610ee7565b6108d5565b005b6101e060048036038101906101db9190610ee7565b610aa8565b6040516101ed9190610f2f565b60405180910390f35b610210600480360381019061020b9190610faf565b610ac8565b60405161021d9190610f2f565b60405180910390f35b61022e610b82565b60405161023b9190610db4565b60405180910390f35b61025e60048036038101906102599190610dfb565b610b88565b005b610268610c65565b6040516102759190610db4565b60405180910390f35b610286610c6b565b604051610293919061101e565b60405180910390f35b6000600260003373ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff16815260200190815260200160002060009054906101000a900460ff1661032a576040517f08c379a000000000000000000000000000000000000000000000000000000000815260040161032190611096565b60405180910390fd5b6005600081548092919061033d906110e5565b9190505550600554905060006006600083815260200190815260200160002090508281600001819055506001816001018190555060018160030160003373ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff16815260200190815260200160002060006101000a81548160ff0219169083151502179055503373ffffffffffffffffffffffffffffffffffffffff16827f17dc9eee303ac15ccd35a46067feef934dbebf9dab5db2268acd5db7bf325728856040516104129190610f14565b60405180910390a350919050565b60066020528060005260406000206000915090508060000154908060010154908060020160009054906101000a900460ff16905083565b600260003373ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff16815260200190815260200160002060009054906101000a900460ff166104e3576040517f08c379a00000000000000000000000000000000000000000000000000000000081526004016104da90611096565b60405180910390fd5b60006006600083815260200190815260200160002090506000801b816000015403610543576040517f08c379a000000000000000000000000000000000000000000000000000000000815260040161053a90611179565b60405180910390fd5b8060020160009054906101000a900460ff1615610595576040517f08c379a000000000000000000000000000000000000000000000000000000000815260040161058c906111e5565b60405180910390fd5b8060030160003373ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff16815260200190815260200160002060009054906101000a900460ff1615610624576040517f08c379a000000000000000000000000000000000000000000000000000000000815260040161061b90611251565b60405180910390fd5b60018160030160003373ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff16815260200190815260200160002060006101000a81548160ff021916908315150217905550806001016000815480929190610693906110e5565b91905055503373ffffffffffffffffffffffffffffffffffffffff16827f34647120636ce03d739347e28e9d1bdd34fd03d066ae60439fb1be2721ad16cd60405160405180910390a36004548160010154106106f3576106f282610c91565b5b5050565b60055481565b600160009054906101000a900473ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff163373ffffffffffffffffffffffffffffffffffffffff161461078d576040517f08c379a0000000000000000000000000000000000000000000000000000000008152600401610784906112bd565b60405180910390fd5b600260008273ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff16815260200190815260200160002060009054906101000a900460ff16610819576040517f08c379a000000000000000000000000000000000000000000000000000000000815260040161081090611329565b60405180910390fd5b6000600260008373ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff16815260200190815260200160002060006101000a81548160ff0219169083151502179055506003600081548092919061088490611349565b91905055508073ffffffffffffffffffffffffffffffffffffffff167f1b0b878d06167e60e076b932df41de2b519d804c80445961e705ffbc98091f8760405160405180910390a250565b60005481565b600160009054906101000a900473ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff163373ffffffffffffffffffffffffffffffffffffffff1614610965576040517f08c379a000000000000000000000000000000000000000000000000000000000815260040161095c906112bd565b60405180910390fd5b600260008273ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff16815260200190815260200160002060009054906101000a900460ff16156109f2576040517f08c379a00000000000000000000000000000000000000000000000000000000081526004016109e9906113be565b60405180910390fd5b6001600260008373ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff16815260200190815260200160002060006101000a81548160ff02191690831515021790555060036000815480929190610a5d906110e5565b91905055508073ffffffffffffffffffffffffffffffffffffffff167f0bfb62b1fbb00013554ed3ff21ca179a519aee08ccf015aed3482362436b6b3560405160405180910390a250565b60026020528060005260406000206000915054906101000a900460ff1681565b60008082905060005b85859050811015610b72576000868683818110610af157610af06113de565b5b90506020020135905080831015610b32578281604051602001610b1592919061142e565b604051602081830303815290604052805190602001209250610b5e565b8083604051602001610b4592919061142e565b6040516020818303038152906040528051906020012092505b508080610b6a906110e5565b915050610ad1565b5060005481149150509392505050565b60045481565b600160009054906101000a900473ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff163373ffffffffffffffffffffffffffffffffffffffff1614610c18576040517f08c379a0000000000000000000000000000000000000000000000000000000008152600401610c0f906112bd565b60405180910390fd5b60008111610c5b576040517f08c379a0000000000000000000000000000000000000000000000000000000008152600401610c52906114cc565b60405180910390fd5b8060048190555050565b60035481565b600160009054906101000a900473ffffffffffffffffffffffffffffffffffffffff1681565b60006006600083815260200190815260200160002090508060020160009054906101000a900460ff1615610cc55750610d2b565b806000015460008190555060018160020160006101000a81548160ff021916908315150217905550817f56a007d3eea04bd347e571f3451382cb2a33ef5fd102b9a63846ff8d787f43cf8260000154604051610d219190610f14565b60405180910390a2505b50565b600080fd5b600080fd5b6000819050919050565b610d4b81610d38565b8114610d5657600080fd5b50565b600081359050610d6881610d42565b92915050565b600060208284031215610d8457610d83610d2e565b5b6000610d9284828501610d59565b91505092915050565b6000819050919050565b610dae81610d9b565b82525050565b6000602082019050610dc96000830184610da5565b92915050565b610dd881610d9b565b8114610de357600080fd5b50565b600081359050610df581610dcf565b92915050565b600060208284031215610e1157610e10610d2e565b5b6000610e1f84828501610de6565b91505092915050565b610e3181610d38565b82525050565b60008115159050919050565b610e4c81610e37565b82525050565b6000606082019050610e676000830186610e28565b610e746020830185610da5565b610e816040830184610e43565b949350505050565b600073ffffffffffffffffffffffffffffffffffffffff82169050919050565b6000610eb482610e89565b9050919050565b610ec481610ea9565b8114610ecf57600080fd5b50565b600081359050610ee181610ebb565b92915050565b600060208284031215610efd57610efc610d2e565b5b6000610f0b84828501610ed2565b91505092915050565b6000602082019050610f296000830184610e28565b92915050565b6000602082019050610f446000830184610e43565b92915050565b600080fd5b600080fd5b600080fd5b60008083601f840112610f6f57610f6e610f4a565b5b8235905067ffffffffffffffff811115610f8c57610f8b610f4f565b5b602083019150836020820283011115610fa857610fa7610f54565b5b9250929050565b600080600060408486031215610fc857610fc7610d2e565b5b600084013567ffffffffffffffff811115610fe657610fe5610d33565b5b610ff286828701610f59565b9350935050602061100586828701610d59565b9150509250925092565b61101881610ea9565b82525050565b6000602082019050611033600083018461100f565b92915050565b600082825260208201905092915050565b7f4e6f74207265676973746572656420696e737469747574696f6e000000000000600082015250565b6000611080601a83611039565b915061108b8261104a565b602082019050919050565b600060208201905081810360008301526110af81611073565b9050919050565b7f4e487b7100000000000000000000000000000000000000000000000000000000600052601160045260246000fd5b60006110f082610d9b565b91507fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff8203611122576111216110b6565b5b600182019050919050565b7f50726f706f73616c20646f6573206e6f74206578697374000000000000000000600082015250565b6000611163601783611039565b915061116e8261112d565b602082019050919050565b6000602082019050818103600083015261119281611156565b9050919050565b7f50726f706f73616c20616c726561647920657865637574656400000000000000600082015250565b60006111cf601983611039565b91506111da82611199565b602082019050919050565b600060208201905081810360008301526111fe816111c2565b9050919050565b7f416c726561647920766f74656400000000000000000000000000000000000000600082015250565b600061123b600d83611039565b915061124682611205565b602082019050919050565b6000602082019050818103600083015261126a8161122e565b9050919050565b7f4e6f742061646d696e0000000000000000000000000000000000000000000000600082015250565b60006112a7600983611039565b91506112b282611271565b602082019050919050565b600060208201905081810360008301526112d68161129a565b9050919050565b7f496e737469747574696f6e206e6f742072656769737465726564000000000000600082015250565b6000611313601a83611039565b915061131e826112dd565b602082019050919050565b6000602082019050818103600083015261134281611306565b9050919050565b600061135482610d9b565b915060008203611367576113666110b6565b5b600182039050919050565b7f496e737469747574696f6e20616c726561647920726567697374657265640000600082015250565b60006113a8601e83611039565b91506113b382611372565b602082019050919050565b600060208201905081810360008301526113d78161139b565b9050919050565b7f4e487b7100000000000000000000000000000000000000000000000000000000600052603260045260246000fd5b6000819050919050565b61142861142382610d38565b61140d565b82525050565b600061143a8285611417565b60208201915061144a8284611417565b6020820191508190509392505050565b7f526571756972656420766f746573206d7573742062652067726561746572207460008201527f68616e2030000000000000000000000000000000000000000000000000000000602082015250565b60006114b6602583611039565b91506114c18261145a565b604082019050919050565b600060208201905081810360008301526114e5816114a9565b905091905056fea264697066735822122072f3fa994d66cb1aec64dbfd3ed881507920388d5a7742c6f57e609a2ffffbc264736f6c63430008130033"; // 替换为真实的字节码

// --- 全局变量 ---
let contractInstance;
let merkleTree;
let newMerkleRoot;

// --- 辅助函数 ---
function hashData(dataString) { return keccak256(dataString); }
function formatDuration(durationMs) { return `${(durationMs * 1000).toFixed(2)} us`; }

// --- 阶段一：链下 Merkle 树构建 ---
function buildMerkleTree() {
    console.log("====== 阶段一：链下 Merkle 树构建 ======");
    const startTime = performance.now();
    const leaves = Object.values(institutionData).map(data => hashData(data));
    merkleTree = new MerkleTree(leaves, keccak256, { sortPairs: true });
    newMerkleRoot = merkleTree.getRoot();
    const duration = performance.now() - startTime;
    console.log(`> Merkle 树构建完成, 新根哈希: ${newMerkleRoot.toString('hex')}`);
    console.log(`> 耗时: ${formatDuration(duration)} (纯本地计算)\n`);
}

// --- 阶段二：合约部署与联盟设置 ---
async function setupConsortium() {
    console.log("====== 阶段二：部署智能合约与数据上链 ======");
    const requiredVotesForDemo = 3; 

    // --- 3.1 合约部署 (写入操作) ---
    console.log("[2.1] Admin 正在部署合约...");
    const factory = new ethers.ContractFactory(abi, bytecode, adminWallet);
    let currentNonce = await provider.getTransactionCount(adminWallet.address);
    console.log(`[调试] Admin钱包起始Nonce为: ${currentNonce}`);

    // --- 写入操作计时开始 (部署) ---
    const startTimeDeploy = performance.now();
    contractInstance = await factory.deploy(requiredVotesForDemo, { nonce: currentNonce });
    await contractInstance.waitForDeployment(); // 等待交易确认
    const durationDeploy = performance.now() - startTimeDeploy;
    // --- 写入操作计时结束 ---
    
    console.log(`> 合约部署成功, 地址: ${contractInstance.target}`);
    console.log(`> 部署耗时: ${formatDuration(durationDeploy)} (交易确认时间)`);
    currentNonce++;

    // --- 3.2 注册联盟成员 (批量写入操作) ---
    console.log("\n[2.2] Admin 正在批量注册联盟成员...");
    const startTimeRegisterLoop = performance.now();
    for (let i = 0; i < institutions.length; i++) {
        const institutionAddress = institutions[i].address;
        const tx = await contractInstance.connect(adminWallet).addInstitution(
            institutionAddress,
            { nonce: currentNonce } 
        );
        await tx.wait(); // 等待单次注册交易确认
        console.log(`> 机构 ${i + 1} 注册成功。`);
        currentNonce++; 
    }
    const durationRegisterLoop = performance.now() - startTimeRegisterLoop;
    console.log(`> 批量注册总耗时: ${formatDuration(durationRegisterLoop)} (共 ${institutions.length} 笔交易)`);
    console.log(`----------------------------------------\n`);
}

// --- 阶段三：多方治理更新 Merkle Root ---
async function governRootUpdate() {
    console.log("====== 阶段三：多方治理更新 Merkle Root ======");
    let proposalId = 0;

    // 3.1 机构1 发起提案 (写入操作)
    console.log(`[3.1] 机构 1 正在发起更新根哈希的提案...`);
    // --- 写入操作计时开始 (提案) ---
    const startTimeProposal = performance.now();
    let tx = await contractInstance.connect(institutionWallet1).proposeNewRoot(newMerkleRoot);
    let receipt = await tx.wait();
    const durationProposal = performance.now() - startTimeProposal;
    // --- 写入操作计时结束 ---
    console.log(`> 提案交易确认耗时: ${formatDuration(durationProposal)}`);

    // 解析提案ID
    const proposalEvent = receipt.logs.find(log => {
        try { return contractInstance.interface.parseLog(log)?.name === "RootProposalCreated"; } catch (e) { return false; }
    });
    proposalId = proposalEvent.args.proposalId;
    console.log(`> 提案创建成功, Proposal ID: ${proposalId}`);

    // 3.2 机构 2 投票 (写入操作)
    console.log(`\n[3.2] 机构 2 正在为提案 #${proposalId} 投票...`);
    const startTimeVote2 = performance.now();
    tx = await contractInstance.connect(institutionWallet2).voteForProposal(proposalId);
    await tx.wait();
    const durationVote2 = performance.now() - startTimeVote2;
    console.log(`> 机构 2 投票成功。投票交易耗时: ${formatDuration(durationVote2)}`);

    // 3.3 机构 3 投票 (写入操作)
    console.log(`\n[3.3] 机构 3 正在为提案 #${proposalId} 投票...`);
    const startTimeVote3 = performance.now();
    tx = await contractInstance.connect(institutionWallet3).voteForProposal(proposalId);
    await tx.wait();
    const durationVote3 = performance.now() - startTimeVote3;
    console.log(`> 机构 3 投票成功。投票交易耗时: ${formatDuration(durationVote3)}`);
    console.log(`----------------------------------------\n`);
}

// --- 阶段四：链下验证 (Off-Chain Verification) ---
// *** 这是修改的核心部分 ***
async function simulateOffChainVerification() {
    console.log(`====== 阶段四：模拟链下验证 (Off-Chain Verification) ======`);
    const dataToVerify = "Data from Institution Charlie";
    const leafToVerify = hashData(dataToVerify);
    
    // 1. 准备本地数据和证明路径
    const proofFromLibrary = merkleTree.getProof(leafToVerify);

    // 2. 从区块链读取权威的 Merkle Root
    console.log("[4.1] 正在从智能合约读取权威 Merkle Root...");
    const startTimeRead = performance.now();
    const storedRoot = await contractInstance.currentMerkleRoot();
    const durationRead = performance.now() - startTimeRead;
    console.log(`> 读取耗时: ${formatDuration(durationRead)}`);

    // 3. 在本地执行验证计算
    // 我们使用 merkletreejs 库的 .verify() 方法在本地模拟计算过程。
    // 它会根据 proof 和 leaf 重新计算根，然后和 storedRoot 比较。
    console.log("[4.2] 正在本地执行验证计算...");
    const startTimeVerify = performance.now();
    const isValidOffChain = merkleTree.verify(proofFromLibrary, leafToVerify, storedRoot);
    const durationVerify = performance.now() - startTimeVerify;
    console.log(`> 本地计算耗时: ${formatDuration(durationVerify)} (几乎为零)`);

    // 4. 输出结果
    console.log("\n[4.3] 验证结果:");
    if (isValidOffChain) {
        console.log(`✅ 成功: 数据 "${dataToVerify}" 经验证完整有效。`);
    } else {
        console.log(`❌ 失败: 数据验证失败 (本地计算的根与链上存储的根不匹配)。`);
    }
}
// --- 执行流程 ---
async function main() {

    buildMerkleTree();
    await setupConsortium();
    await governRootUpdate();
    await simulateOffChainVerification(); // 调用新的链下验证函数
}

main().catch(error => {
    console.error("\n========= SCRIPT FAILED =========");
    console.error(error);
    process.exit(1);
});