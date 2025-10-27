import * as github from '@actions/github'
import * as core from '@actions/core'
import * as git from './git.js'

const getCurrentRepoMetadata = () => {
  const { repo, owner } = github.context.repo
  const serverUrl = git.getServerUrl(
    github.context.payload.repository?.html_url
  )
  return {
    name: repo,
    owner: {
      login: owner
    },

    html_url: `${serverUrl}/${owner}/${repo}`
  }
}

const getCurrentPRID = () => {
  const pr = github.context.payload.pull_request
  if (!pr) {
    throw new Error('This action can only be run in PR context')
  }
  return pr.number
}

export const leaveComment = async (
  body: string,
  token: string,
  extended = false
) => {
  const repoMetadata = getCurrentRepoMetadata()
  const client = github.getOctokit(token)
  const { data: comments } = await client.rest.issues.listComments({
    owner: repoMetadata.owner.login,
    repo: repoMetadata.name,
    issue_number: getCurrentPRID()
  })

  const previousComment = comments.find((c) => {
    return c.body?.includes(
      extended
        ? '## Extended Diagnostics Comparison'
        : '## Diagnostics Comparison'
    )
  })

  if (previousComment) {
    core.debug(`Updating comment:\n${body}`)
    await client.rest.issues.updateComment({
      owner: repoMetadata.owner.login,
      repo: repoMetadata.name,
      comment_id: previousComment.id,
      issue_number: getCurrentPRID(),
      body
    })
    return previousComment
  }

  core.debug(`Sending new comment:\n${body}`)
  const { data: createCommentResponse } =
    await client.rest.issues.createComment({
      owner: repoMetadata.owner.login,
      repo: repoMetadata.name,
      issue_number: getCurrentPRID(),
      body
    })

  return createCommentResponse
}
