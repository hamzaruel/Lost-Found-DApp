// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.39;

/// @title Lost & Found community report board
/// @notice Learning project: report text is public on-chain data. Do not put private details here.
contract LostFound {
    enum ReportKind {
        Lost,
        Found
    }

    enum Status {
        Open,
        ClaimPending,
        Resolved,
        Cancelled
    }

    struct Report {
        uint256 id;
        address reporter;
        ReportKind kind;
        string title;
        string category;
        string locationArea;
        uint256 createdAt;
        Status status;
        address claimant;
    }

    uint256 private nextReportId = 1;
    mapping(uint256 => Report) private reportsById;
    uint256[] private reportIds;

    event ReportCreated(
        uint256 indexed reportId,
        address indexed reporter,
        ReportKind kind,
        string title,
        uint256 createdAt
    );
    event ClaimRequested(uint256 indexed reportId, address indexed claimant);
    event ClaimRejected(uint256 indexed reportId, address indexed claimant);
    event ClaimApproved(uint256 indexed reportId, address indexed claimant);
    event ReportCancelled(uint256 indexed reportId, address indexed reporter);

    /// @notice Adds a Lost or Found report. Short, non-sensitive text is recommended.
    function createReport(
        ReportKind kind,
        string calldata title,
        string calldata category,
        string calldata locationArea
    ) external returns (uint256 reportId) {
        require(bytes(title).length > 0, "Title is required");
        require(bytes(category).length > 0, "Category is required");
        require(bytes(locationArea).length > 0, "Area is required");

        reportId = nextReportId;
        nextReportId += 1;

        Report storage newReport = reportsById[reportId];
        newReport.id = reportId;
        newReport.reporter = msg.sender;
        newReport.kind = kind;
        newReport.title = title;
        newReport.category = category;
        newReport.locationArea = locationArea;
        newReport.createdAt = block.timestamp;
        newReport.status = Status.Open;
        newReport.claimant = address(0);
        reportIds.push(reportId);

        emit ReportCreated(reportId, msg.sender, kind, title, block.timestamp);
    }

    /// @notice Sends one claim request for an open report. The reporter must review it.
    function requestClaim(uint256 reportId) external {
        Report storage report = _getReport(reportId);
        require(report.status == Status.Open, "Report is not open");
        require(msg.sender != report.reporter, "Reporter cannot claim own report");

        report.claimant = msg.sender;
        report.status = Status.ClaimPending;

        emit ClaimRequested(reportId, msg.sender);
    }

    /// @notice Reporter accepts the pending claimant and marks the report resolved.
    function approveClaim(uint256 reportId) external {
        Report storage report = _getReport(reportId);
        require(msg.sender == report.reporter, "Only reporter can approve");
        require(report.status == Status.ClaimPending, "No claim is pending");

        report.status = Status.Resolved;
        emit ClaimApproved(reportId, report.claimant);
    }

    /// @notice Reporter rejects a pending claim so another person can request a claim.
    function rejectClaim(uint256 reportId) external {
        Report storage report = _getReport(reportId);
        require(msg.sender == report.reporter, "Only reporter can reject");
        require(report.status == Status.ClaimPending, "No claim is pending");

        address rejectedClaimant = report.claimant;
        report.claimant = address(0);
        report.status = Status.Open;

        emit ClaimRejected(reportId, rejectedClaimant);
    }

    /// @notice Reporter can cancel an open report that has no pending claim.
    function cancelReport(uint256 reportId) external {
        Report storage report = _getReport(reportId);
        require(msg.sender == report.reporter, "Only reporter can cancel");
        require(report.status == Status.Open, "Report is not open");

        report.status = Status.Cancelled;
        emit ReportCancelled(reportId, msg.sender);
    }

    /// @notice Returns one report by its ID.
    function getReport(uint256 reportId) external view returns (Report memory) {
        return _getReport(reportId);
    }

    /// @notice Returns all reports. Suitable for this small learning project; add pagination later.
    function getAllReports() external view returns (Report[] memory allReports) {
        allReports = new Report[](reportIds.length);

        for (uint256 i = 0; i < reportIds.length; i++) {
            allReports[i] = reportsById[reportIds[i]];
        }
    }

    function getReportCount() external view returns (uint256) {
        return reportIds.length;
    }

    function _getReport(uint256 reportId) internal view returns (Report storage report) {
        report = reportsById[reportId];
        require(report.reporter != address(0), "Report does not exist");
    }
}
