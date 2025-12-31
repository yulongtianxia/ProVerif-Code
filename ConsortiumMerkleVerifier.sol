// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title ConsortiumMerkleVerifier
 * @dev 采用 M-of-N 投票机制来更新 Merkle 根的联盟合约。
 * 允许多个已注册的机构共同治理系统的权威数据根。
 */
contract ConsortiumMerkleVerifier {

    // --- 状态变量 ---
    bytes32 public currentMerkleRoot; // 权威 Merkle 根
    address public admin; // 合约的超级管理员（用于添加/删除机构成员）

    // --- 联盟成员管理 ---
    mapping(address => bool) public institutions; // 注册机构列表
    uint public institutionCount; // 机构数量
    uint public requiredVotes; // 更新根所需的最小票数

    // --- 提案系统 ---
    struct Proposal {
        bytes32 newRoot;         // 提议的新根哈希
        uint voteCount;          // 当前获得的票数
        bool executed;           // 是否已执行
        mapping(address => bool) voters; // 记录已投票的机构，防止重复投票
    }

    uint public proposalCounter; // 提案ID计数器
    mapping(uint => Proposal) public proposals; // 存储所有提案

    // --- 事件 ---
    event InstitutionAdded(address indexed institution);
    event InstitutionRemoved(address indexed institution);
    event RootProposalCreated(uint indexed proposalId, bytes32 newRoot, address indexed proposer);
    event ProposalVoted(uint indexed proposalId, address indexed voter);
    event ProposalExecuted(uint indexed proposalId, bytes32 newRoot);

    // --- 修饰符 ---
    modifier onlyAdmin() {
        require(msg.sender == admin, "Not admin");
        _;
    }

    modifier onlyInstitution() {
        require(institutions[msg.sender], "Not registered institution");
        _;
    }

    // --- 构造函数 ---
    constructor(uint _requiredVotes) {
        admin = msg.sender;
        require(_requiredVotes > 0, "Required votes must be greater than 0");
        requiredVotes = _requiredVotes;
    }

    // --- 机构管理功能 ---

    function addInstitution(address institutionAddress) external onlyAdmin {
        require(!institutions[institutionAddress], "Institution already registered");
        institutions[institutionAddress] = true;
        institutionCount++;
        emit InstitutionAdded(institutionAddress);
    }

    function removeInstitution(address institutionAddress) external onlyAdmin {
        require(institutions[institutionAddress], "Institution not registered");
        institutions[institutionAddress] = false;
        institutionCount--; // 注意：应确保 institutionCount >= requiredVotes 仍然成立
        emit InstitutionRemoved(institutionAddress);
    }
    
    function setRequiredVotes(uint _newRequiredVotes) external onlyAdmin {
        require(_newRequiredVotes > 0, "Required votes must be greater than 0");
        requiredVotes = _newRequiredVotes;
    }

    // --- Merkle 根更新治理 ---

    /**
     * @notice 步骤1：机构发起一个更新 Merkle 根的提案
     * @param newRoot 提议的新 Merkle 根哈希
     */
    function proposeNewRoot(bytes32 newRoot) external onlyInstitution returns (uint proposalId) {
        proposalCounter++;
        proposalId = proposalCounter;
        Proposal storage proposal = proposals[proposalId];
        proposal.newRoot = newRoot;

        // 发起人自动投一票
        proposal.voteCount = 1;
        proposal.voters[msg.sender] = true;

        emit RootProposalCreated(proposalId, newRoot, msg.sender);
    }

    /**
     * @notice 步骤2：其他机构对提案进行投票
     */
    function voteForProposal(uint proposalId) external onlyInstitution {
        Proposal storage proposal = proposals[proposalId];
        require(proposal.newRoot != bytes32(0), "Proposal does not exist");
        require(!proposal.executed, "Proposal already executed");
        require(!proposal.voters[msg.sender], "Already voted");

        proposal.voters[msg.sender] = true;
        proposal.voteCount++;
        emit ProposalVoted(proposalId, msg.sender);

        // 检查是否达到执行条件并自动执行
        if (proposal.voteCount >= requiredVotes) {
            _executeProposal(proposalId);
        }
    }
    
    /**
     * @notice 内部函数：执行提案，更新根哈希
     */
    function _executeProposal(uint proposalId) internal {
        Proposal storage proposal = proposals[proposalId];
        // 确保只执行一次 (虽然在 voteForProposal 中有检查，但增加一层保险)
        if (proposal.executed) return; 

        currentMerkleRoot = proposal.newRoot;
        proposal.executed = true;
        emit ProposalExecuted(proposalId, proposal.newRoot);
    }

    // --- 数据验证功能 (与之前相同) ---

    function verifyProof(bytes32[] calldata proof, bytes32 leaf) external view returns (bool) {
        bytes32 computedHash = leaf;
        for (uint256 i = 0; i < proof.length; i++) {
            bytes32 proofElement = proof[i];
            if (computedHash < proofElement) {
                computedHash = keccak256(abi.encodePacked(computedHash, proofElement));
            } else {
                computedHash = keccak256(abi.encodePacked(proofElement, computedHash));
            }
        }
        return computedHash == currentMerkleRoot;
    }
}