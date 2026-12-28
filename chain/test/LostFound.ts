import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("LostFound", function () {
  async function deployLostFound() {
    const [reporter, claimant, otherPerson] = await ethers.getSigners();
    const lostFound = await ethers.deployContract("LostFound", [], reporter);

    return { lostFound, reporter, claimant, otherPerson };
  }

  async function createOpenReport(lostFound: Awaited<ReturnType<typeof deployLostFound>>["lostFound"]) {
    await lostFound.createReport(
      0n,
      "Black wireless headphones",
      "Electronics",
      "Central Library, Lahore",
    );
  }

  it("creates a Lost report with the reporter and Open status", async function () {
    const { lostFound, reporter } = await deployLostFound();

    await expect(
      lostFound.createReport(
        0,
        "Black wireless headphones",
        "Electronics",
        "Central Library, Lahore",
      ),
    ).to.emit(lostFound, "ReportCreated");

    const report = await lostFound.getReport(1n);
    expect(report.id).to.equal(1n);
    expect(report.reporter).to.equal(reporter.address);
    expect(report.kind).to.equal(0n);
    expect(report.title).to.equal("Black wireless headphones");
    expect(report.status).to.equal(0n);
    expect(await lostFound.getReportCount()).to.equal(1n);
  });

  it("rejects a report with an empty title", async function () {
    const { lostFound } = await deployLostFound();

    await expect(
      lostFound.createReport(0n, "", "Electronics", "Central Library, Lahore"),
    ).to.be.revertedWith("Title is required");
  });

  it("lets another wallet request a claim and marks it pending", async function () {
    const { lostFound, claimant } = await deployLostFound();
    await createOpenReport(lostFound);

    await expect(lostFound.connect(claimant).requestClaim(1n))
      .to.emit(lostFound, "ClaimRequested")
      .withArgs(1n, claimant.address);

    const report = await lostFound.getReport(1n);
    expect(report.claimant).to.equal(claimant.address);
    expect(report.status).to.equal(1n);
  });

  it("does not let the reporter claim their own report", async function () {
    const { lostFound, reporter } = await deployLostFound();
    await createOpenReport(lostFound);

    await expect(lostFound.connect(reporter).requestClaim(1n)).to.be.revertedWith(
      "Reporter cannot claim own report",
    );
  });

  it("only lets the reporter approve a pending claim", async function () {
    const { lostFound, claimant, otherPerson } = await deployLostFound();
    await createOpenReport(lostFound);
    await lostFound.connect(claimant).requestClaim(1n);

    await expect(lostFound.connect(otherPerson).approveClaim(1n)).to.be.revertedWith(
      "Only reporter can approve",
    );
  });

  it("marks a report Resolved when the reporter approves its claim", async function () {
    const { lostFound, reporter, claimant } = await deployLostFound();
    await createOpenReport(lostFound);
    await lostFound.connect(claimant).requestClaim(1n);

    await expect(lostFound.connect(reporter).approveClaim(1n))
      .to.emit(lostFound, "ClaimApproved")
      .withArgs(1n, claimant.address);

    const report = await lostFound.getReport(1n);
    expect(report.status).to.equal(2n);
    expect(report.claimant).to.equal(claimant.address);
  });

  it("reopens a report after the reporter rejects its claim", async function () {
    const { lostFound, reporter, claimant } = await deployLostFound();
    await createOpenReport(lostFound);
    await lostFound.connect(claimant).requestClaim(1n);

    await expect(lostFound.connect(reporter).rejectClaim(1n))
      .to.emit(lostFound, "ClaimRejected")
      .withArgs(1n, claimant.address);

    const report = await lostFound.getReport(1n);
    expect(report.status).to.equal(0n);
    expect(report.claimant).to.equal(ethers.ZeroAddress);
  });

  it("lets the reporter cancel an open report", async function () {
    const { lostFound, reporter } = await deployLostFound();
    await createOpenReport(lostFound);

    await expect(lostFound.connect(reporter).cancelReport(1n))
      .to.emit(lostFound, "ReportCancelled")
      .withArgs(1n, reporter.address);

    expect((await lostFound.getReport(1n)).status).to.equal(3n);
  });

  it("rejects actions for a report ID that does not exist", async function () {
    const { lostFound, claimant } = await deployLostFound();

    await expect(lostFound.connect(claimant).requestClaim(99n)).to.be.revertedWith(
      "Report does not exist",
    );
  });
});
